import type { FastifyInstance } from "fastify";
import type { Prisma } from "@prisma/client";
import { CATEGORY_IDS, MAX_PHOTOS, REGIONS } from "@obmen/shared";
import { z } from "zod";
import { optionalAuth, requireAuth, userId } from "../lib/auth";
import { conflict, forbidden, notFound } from "../lib/errors";
import { parse } from "../lib/validate";
import { closeOffersForWithdrawnItem } from "../services/offers";
import type { Ctx } from "./context";

const listQuery = z.object({
  q: z.string().trim().max(100).optional(),
  category: z.enum(CATEGORY_IDS).optional(),
  city: z.enum(REGIONS).optional(),
  owner: z.string().optional(),
  cursor: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(50).default(24),
});

function photoList(publicApiUrl: string) {
  // Фақат ўз серверимизга юкланган расмларни қабул қиламиз.
  return z
    .array(z.string())
    .max(MAX_PHOTOS, `энг кўпи билан ${MAX_PHOTOS} та расм`)
    .transform((arr) => arr.map((u) => (u.startsWith(publicApiUrl) ? u.slice(publicApiUrl.length) : u)))
    .refine((arr) => arr.every((u) => /^\/uploads\/[A-Za-z0-9_.-]+$/.test(u)), "расм манзили нотўғри");
}

export async function itemRoutes(app: FastifyInstance, { db, cfg, ser, emit }: Ctx) {
  const itemBody = z.object({
    title: z.string().trim().min(3, "камида 3 та белги").max(100),
    description: z.string().trim().max(3000).default(""),
    category: z.enum(CATEGORY_IDS),
    city: z.enum(REGIONS),
    wants: z.string().trim().max(300).nullable().optional(),
    photos: photoList(cfg.publicApiUrl).default([]),
  });
  const itemPatch = itemBody.partial().extend({
    status: z.enum(["ACTIVE", "HIDDEN"]).optional(),
  });

  app.get("/items", async (req) => {
    const q = parse(listQuery, req.query);
    const where: Prisma.ItemWhereInput = { status: "ACTIVE" };
    if (q.category) where.category = q.category;
    if (q.city) where.city = q.city;
    if (q.owner) where.ownerId = q.owner;
    if (q.q) {
      where.OR = [
        { title: { contains: q.q, mode: "insensitive" } },
        { description: { contains: q.q, mode: "insensitive" } },
        { wants: { contains: q.q, mode: "insensitive" } },
      ];
    }
    const rows = await db.item.findMany({
      where,
      include: { owner: true },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: q.limit + 1,
      ...(q.cursor ? { cursor: { id: q.cursor }, skip: 1 } : {}),
    });
    const hasMore = rows.length > q.limit;
    const page = rows.slice(0, q.limit);
    return { items: page.map((i) => ser.item(i)), nextCursor: hasMore ? page[page.length - 1].id : null };
  });

  app.get("/items/:id", { preHandler: optionalAuth }, async (req) => {
    const { id } = parse(z.object({ id: z.string() }), req.params);
    const item = await db.item.findUnique({ where: { id }, include: { owner: true } });
    if (!item || item.status === "DELETED") throw notFound("Буюм топилмади");
    const viewer = req.user?.sub;
    if (item.status === "HIDDEN" && item.ownerId !== viewer) throw notFound("Буюм топилмади");
    if (viewer !== item.ownerId) {
      await db.item.update({ where: { id }, data: { views: { increment: 1 } } });
    }
    const [offersCount, tradesCount] = await Promise.all([
      db.offer.count({ where: { targetItemId: id, status: "PENDING" } }),
      db.trade.count({ where: { OR: [{ itemAId: id }, { itemBId: id }] } }),
    ]);
    return { ...ser.item(item), offersCount, tradesCount };
  });

  /** Буюмнинг «саёҳати»: қайси қўллардан ўтгани. */
  app.get("/items/:id/history", async (req) => {
    const { id } = parse(z.object({ id: z.string() }), req.params);
    const trades = await db.trade.findMany({
      where: { OR: [{ itemAId: id }, { itemBId: id }] },
      include: { userA: true, userB: true, itemA: { include: { owner: true } }, itemB: { include: { owner: true } } },
      orderBy: { createdAt: "asc" },
    });
    return trades.map((t) => {
      const asA = t.itemAId === id;
      return {
        tradeId: t.id,
        date: t.createdAt.toISOString(),
        from: ser.user(asA ? t.userA : t.userB),
        to: ser.user(asA ? t.userB : t.userA),
        exchangedFor: ser.item(asA ? t.itemB : t.itemA),
      };
    });
  });

  app.post("/items", { preHandler: requireAuth }, async (req, reply) => {
    const body = parse(itemBody, req.body);
    const item = await db.item.create({
      data: { ...body, wants: body.wants || null, ownerId: userId(req) },
      include: { owner: true },
    });
    reply.code(201);
    return ser.item(item);
  });

  app.patch("/items/:id", { preHandler: requireAuth }, async (req) => {
    const { id } = parse(z.object({ id: z.string() }), req.params);
    const body = parse(itemPatch, req.body);
    const item = await db.item.findUnique({ where: { id } });
    if (!item || item.status === "DELETED") throw notFound("Буюм топилмади");
    if (item.ownerId !== userId(req)) throw forbidden();
    if (item.status === "RESERVED") {
      throw conflict("Келишилган алмашувдаги буюмни ўзгартириб бўлмайди", "item_reserved");
    }

    const { status, ...fields } = body;
    if (status === "HIDDEN" && item.status === "ACTIVE") {
      const r = await closeOffersForWithdrawnItem(db, userId(req), id, false);
      emit(r.events);
    }
    const updated = await db.item.update({
      where: { id },
      data: { ...fields, ...(status ? { status } : {}) },
      include: { owner: true },
    });
    return ser.item(updated);
  });

  app.delete("/items/:id", { preHandler: requireAuth }, async (req, reply) => {
    const { id } = parse(z.object({ id: z.string() }), req.params);
    const r = await closeOffersForWithdrawnItem(db, userId(req), id, true);
    emit(r.events);
    reply.code(204);
    return null;
  });

}
