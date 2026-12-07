import type { FastifyInstance } from "fastify";
import type { OfferStatus } from "@prisma/client";
import { z } from "zod";
import { requireAuth, userId } from "../lib/auth";
import { MAX_REVIEW_TEXT } from "@obmen/shared";
import { forbidden, notFound } from "../lib/errors";
import { offerInclude } from "../lib/serialize";
import { requireAgeConfirmed } from "../lib/age";
import { parse } from "../lib/validate";
import {
  MAX_CASH,
  acceptOffer,
  cancelOffer,
  confirmTrade,
  createOffer,
  rejectOffer,
  sendMessage,
} from "../services/offers";
import { upsertReview } from "../services/reviews";
import type { Ctx } from "./context";

const idParam = z.object({ id: z.string() });

export async function offerRoutes(app: FastifyInstance, { db, ser, emit }: Ctx) {
  app.addHook("preHandler", requireAuth);

  app.get("/offers", async (req) => {
    const q = parse(
      z.object({
        box: z.enum(["incoming", "outgoing", "all"]).default("all"),
        status: z.enum(["PENDING", "ACCEPTED", "REJECTED", "CANCELLED", "COMPLETED"]).optional(),
        item: z.string().optional(),
      }),
      req.query,
    );
    const me = userId(req);
    // Архивдан ўчирганлари (…Hidden) кўрсатилмайди.
    const asTo = { toUserId: me, toHidden: false };
    const asFrom = { fromUserId: me, fromHidden: false };
    const who = q.box === "incoming" ? asTo : q.box === "outgoing" ? asFrom : { OR: [asTo, asFrom] };
    const rows = await db.offer.findMany({
      where: {
        ...who,
        ...(q.status ? { status: q.status } : {}),
        ...(q.item ? { AND: [{ OR: [{ targetItemId: q.item }, { offeredItemId: q.item }] }] } : {}),
      },
      include: offerInclude,
      orderBy: { updatedAt: "desc" },
      take: 200,
    });
    return rows.map((o) => ser.offer(o));
  });

  /** Архивни тозалаш: танланган ёпилган таклифлар фақат шу фойдаланувчининг рўйхатидан ўчади. */
  app.post("/offers/hide", async (req) => {
    const { ids } = parse(z.object({ ids: z.array(z.string()).min(1).max(500) }), req.body);
    const me = userId(req);
    const closed = { id: { in: ids }, status: { in: ["REJECTED", "CANCELLED", "COMPLETED"] as OfferStatus[] } };
    const [a, b] = await db.$transaction([
      db.offer.updateMany({ where: { ...closed, fromUserId: me }, data: { fromHidden: true } }),
      db.offer.updateMany({ where: { ...closed, toUserId: me }, data: { toHidden: true } }),
    ]);
    return { hidden: a.count + b.count };
  });

  app.get("/offers/:id", async (req) => {
    const { id } = parse(idParam, req.params);
    const o = await db.offer.findUnique({ where: { id }, include: offerInclude });
    if (!o) throw notFound("err.offerNotFound");
    const me = userId(req);
    if (o.fromUserId !== me && o.toUserId !== me) throw forbidden();
    if (o.status !== "COMPLETED") return ser.offer(o);
    // Якунланган алмашув: иккала томоннинг баҳоларини ҳам қўшамиз.
    const reviews = await db.review.findMany({ where: { trade: { offerId: o.id } }, include: { author: true } });
    const mine = reviews.find((r) => r.authorId === me);
    const theirs = reviews.find((r) => r.authorId !== me);
    return {
      ...ser.offer(o),
      myReview: mine ? ser.review(mine) : null,
      partnerReview: theirs ? ser.review(theirs) : null,
    };
  });

  /** Алмашувдан кейин шерикка баҳо қўйиш ёки баҳони ўзгартириш. */
  app.post("/offers/:id/review", async (req, reply) => {
    const { id } = parse(idParam, req.params);
    const body = parse(
      z.object({
        rating: z.number().int().min(1).max(5),
        text: z.string().max(MAX_REVIEW_TEXT).nullable().optional(),
      }),
      req.body,
    );
    const r = await upsertReview(db, userId(req), id, body);
    emit(r.events);
    reply.code(r.events.length ? 201 : 200);
    return ser.review(r.value);
  });

  app.post("/offers", async (req, reply) => {
    const body = parse(
      z.object({
        targetItemId: z.string(),
        // Текин буюмга сўровда берилмайди.
        offeredItemId: z.string().nullable().optional(),
        cashTopUp: z.number().int().min(-MAX_CASH).max(MAX_CASH).default(0),
        message: z.string().max(1000).nullable().optional(),
      }),
      req.body,
    );
    await requireAgeConfirmed(db, userId(req));
    const r = await createOffer(db, userId(req), body);
    emit(r.events);
    reply.code(201);
    return ser.offer(r.value);
  });

  const actions = { accept: acceptOffer, reject: rejectOffer, cancel: cancelOffer, confirm: confirmTrade } as const;
  for (const [name, fn] of Object.entries(actions)) {
    app.post(`/offers/:id/${name}`, async (req) => {
      const { id } = parse(idParam, req.params);
      const r = await fn(db, userId(req), id);
      emit(r.events);
      return ser.offer(r.value);
    });
  }

  app.get("/offers/:id/messages", async (req) => {
    const { id } = parse(idParam, req.params);
    const { after } = parse(z.object({ after: z.string().datetime().optional() }), req.query);
    const o = await db.offer.findUnique({ where: { id } });
    if (!o) throw notFound("err.offerNotFound");
    const me = userId(req);
    if (o.fromUserId !== me && o.toUserId !== me) throw forbidden();
    const rows = await db.message.findMany({
      where: { offerId: id, ...(after ? { createdAt: { gt: new Date(after) } } : {}) },
      orderBy: { createdAt: "asc" },
      take: 500,
    });
    return rows.map((m) => ser.message(m));
  });

  app.post("/offers/:id/messages", async (req, reply) => {
    const { id } = parse(idParam, req.params);
    const { text } = parse(z.object({ text: z.string().min(1).max(2000) }), req.body);
    const r = await sendMessage(db, userId(req), id, text);
    emit(r.events);
    reply.code(201);
    return ser.message(r.value);
  });
}
