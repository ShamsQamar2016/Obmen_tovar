import type { FastifyInstance } from "fastify";
import { LANGS, REGIONS, type ChainLink } from "@obmen/shared";
import { z } from "zod";
import { requireAuth, userId } from "../lib/auth";
import { notFound } from "../lib/errors";
import { parse } from "../lib/validate";
import { deleteAccount } from "../services/account";
import { dealsOf } from "../services/deals";
import { ratingOf } from "../services/reviews";
import { DB_PHOTO_RE } from "../lib/storage";
import type { Ctx } from "./context";

const updateMe = z.object({
  name: z.string().trim().min(2).max(60).optional(),
  city: z.enum(REGIONS).nullable().optional(),
  phone: z
    .string()
    .trim()
    .regex(/^\+?[0-9 ()-]{7,20}$/)
    .nullable()
    .optional()
    .or(z.literal("").transform(() => null)),
  bio: z.string().trim().max(500).nullable().optional(),
  notifyTelegram: z.boolean().optional(),
  /** Телефон рақами эълонларда бошқаларга кўринсинми. */
  showPhone: z.boolean().optional(),
  lang: z.enum(LANGS).optional(),
  /** «16 ёшдан каттаман ва шартларга розиман». Фақат true юборилади, қайтариб бўлмайди. */
  ageConfirmed: z.literal(true).optional(),
});

export async function userRoutes(app: FastifyInstance, { db, cfg, ser, emit, storage }: Ctx) {
  /** Профил расми: фақат ўзимизга юкланган расм (бегона ҳавола эмас) ёки null — расмни олиб ташлаш. */
  const avatarField = z
    .string()
    .max(500)
    .transform((u) => (u.startsWith(cfg.publicApiUrl + "/") ? u.slice(cfg.publicApiUrl.length) : u))
    .refine((u) => storage.owns(u))
    .nullable()
    .optional();
  const updateMeBody = updateMe.extend({ avatarUrl: avatarField });

  app.get("/me", { preHandler: requireAuth }, async (req) => {
    const u = await db.user.findUnique({ where: { id: userId(req) } });
    if (!u) throw notFound("err.userNotFound");
    return ser.me(u);
  });

  app.patch("/me", { preHandler: requireAuth }, async (req) => {
    const { ageConfirmed, ...data } = parse(updateMeBody, req.body);
    const me = await db.user.findUnique({ where: { id: userId(req) } });
    if (!me) throw notFound("err.userNotFound");
    const u = await db.user.update({
      where: { id: me.id },
      data: { ...data, ...(ageConfirmed && !me.ageConfirmedAt ? { ageConfirmedAt: new Date() } : {}) },
    });
    // Эски расм ўз базамизда бўлса ва бошқа ҳеч қаерда ишлатилмаса — ўчирамиз (жой эгалламасин).
    const oldUrl = me.avatarUrl;
    const old = oldUrl ? DB_PHOTO_RE.exec(oldUrl)?.[1] : undefined;
    if (oldUrl && old && data.avatarUrl !== undefined && oldUrl !== u.avatarUrl) {
      const [inItems, inUsers] = await Promise.all([
        db.item.count({ where: { photos: { has: oldUrl } } }),
        db.user.count({ where: { avatarUrl: oldUrl } }),
      ]);
      if (!inItems && !inUsers) await db.photo.deleteMany({ where: { id: old } });
    }
    return ser.me(u);
  });

  /** Ҳисобни бутунлай ўчириш (қайтариб бўлмайди). Тасдиқ учун {confirm:true} керак. */
  app.delete("/me", { preHandler: requireAuth }, async (req, reply) => {
    parse(z.object({ confirm: z.literal(true) }), req.body ?? {});
    emit(await deleteAccount(db, userId(req)));
    return reply.code(204).send();
  });

  /** Бош саҳифадаги белгилар учун: нечта янги таклиф ва келишилган алмашув бор. */
  app.get("/me/summary", { preHandler: requireAuth }, async (req) => {
    const me = userId(req);
    const [incoming, active] = await Promise.all([
      db.offer.count({ where: { toUserId: me, status: "PENDING" } }),
      db.offer.count({ where: { status: "ACCEPTED", OR: [{ fromUserId: me }, { toUserId: me }] } }),
    ]);
    return { incomingPending: incoming, activeTrades: active };
  });

  app.get("/me/items", { preHandler: requireAuth }, async (req) => {
    const me = userId(req);
    const [items, byItem] = await Promise.all([
      db.item.findMany({
        where: { ownerId: me, status: { not: "DELETED" } },
        include: { owner: true },
        orderBy: { updatedAt: "desc" },
      }),
      // Келишилган буюм ёнида «ким тасдиқлади» кўрсатиш учун.
      dealsOf(db, me),
    ]);
    return items.map((i) => ({ ...ser.item(i), deal: i.status === "RESERVED" ? (byItem.get(i.id) ?? null) : null }));
  });

  /** Сараланганлар (юракча босилган эълонлар), энг янгиси аввал. Ўчирилган/яширилганлар кўрсатилмайди. */
  app.get("/me/favorites", { preHandler: requireAuth }, async (req) => {
    const favs = await db.favorite.findMany({
      where: { userId: userId(req), item: { status: "ACTIVE", owner: { isBlocked: false } } },
      include: { item: { include: { owner: true } } },
      orderBy: { createdAt: "desc" },
      take: 200,
    });
    return favs.map((f) => ser.item(f.item));
  });

  /** Юракчаларни бўяш учун: фақат ID'лар. */
  app.get("/me/favorites/ids", { preHandler: requireAuth }, async (req) => {
    const favs = await db.favorite.findMany({ where: { userId: userId(req) }, select: { itemId: true } });
    return favs.map((f) => f.itemId);
  });

  app.get("/users/:id", async (req) => {
    const { id } = parse(z.object({ id: z.string() }), req.params);
    const u = await db.user.findUnique({ where: { id } });
    if (!u || u.isBlocked) throw notFound("err.userNotFound");
    const [items, trades, rating, reviews] = await Promise.all([
      db.item.findMany({
        where: { ownerId: id, status: "ACTIVE" },
        include: { owner: true },
        orderBy: { createdAt: "desc" },
      }),
      db.trade.count({ where: { OR: [{ userAId: id }, { userBId: id }] } }),
      ratingOf(db, id),
      db.review.findMany({ where: { targetId: id }, include: { author: true }, orderBy: { updatedAt: "desc" }, take: 30 }),
    ]);
    return {
      user: ser.user(u),
      bio: u.bio,
      items: items.map((i) => ser.item(i)),
      tradesCount: trades,
      rating,
      reviews: reviews.map((r) => ser.review(r)),
    };
  });

  /** «Скрепкадан уйгача»: фойдаланувчининг барча алмашувлари вақт бўйича. */
  app.get("/users/:id/chain", async (req) => {
    const { id } = parse(z.object({ id: z.string() }), req.params);
    // Текинга берилган/олинганлар занжирга кирмайди: у ерда фақат алмашувлар.
    const trades = await db.trade.findMany({
      where: { OR: [{ userAId: id }, { userBId: id }], itemAId: { not: null } },
      include: {
        userA: true,
        userB: true,
        itemA: { include: { owner: true } },
        itemB: { include: { owner: true } },
      },
      orderBy: { createdAt: "asc" },
    });
    const chain: ChainLink[] = trades.map((t) => {
      const isA = t.userAId === id;
      return {
        tradeId: t.id,
        date: t.createdAt.toISOString(),
        gave: ser.item(isA ? t.itemA! : t.itemB),
        got: ser.item(isA ? t.itemB : t.itemA!),
        partner: ser.user(isA ? t.userB : t.userA),
        cash: isA ? t.cashTopUp : -t.cashTopUp,
      };
    });
    return chain;
  });
}
