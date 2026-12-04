import type { Prisma } from "@prisma/client";
import type { Db } from "../lib/db";
import { badRequest, conflict, forbidden, notFound } from "../lib/errors";
import { offerInclude } from "../lib/serialize";
import type { FullOffer, NotifyEvent } from "../telegram/notifier";

type Tx = Prisma.TransactionClient;

export const MAX_CASH = 1_000_000_000;

export interface Result<T> {
  value: T;
  events: NotifyEvent[];
}

async function loadOffer(db: Db | Tx, id: string): Promise<FullOffer> {
  const o = await db.offer.findUnique({ where: { id }, include: offerInclude });
  if (!o) throw notFound("Таклиф топилмади");
  return o;
}

/**
 * Берилган буюмлар иштирок этган бошқа очиқ таклифларни ёпади:
 * буюм "нишон" бўлса — рад этилади, буюм "таклиф қилинган" бўлса — бекор қилинади.
 */
async function closeOpenOffersForItems(
  tx: Tx,
  itemIds: string[],
  exceptOfferId: string | null,
  actorId: string,
): Promise<NotifyEvent[]> {
  const others = await tx.offer.findMany({
    where: {
      status: "PENDING",
      id: exceptOfferId ? { not: exceptOfferId } : undefined,
      OR: [{ targetItemId: { in: itemIds } }, { offeredItemId: { in: itemIds } }],
    },
    include: offerInclude,
  });
  const events: NotifyEvent[] = [];
  for (const o of others) {
    if (itemIds.includes(o.targetItemId)) {
      const upd = await tx.offer.update({ where: { id: o.id }, data: { status: "REJECTED" }, include: offerInclude });
      events.push({ type: "offer_rejected", offer: upd, auto: true });
    } else {
      const upd = await tx.offer.update({ where: { id: o.id }, data: { status: "CANCELLED" }, include: offerInclude });
      events.push({ type: "offer_cancelled", offer: upd, by: actorId, auto: true });
    }
  }
  return events;
}

export interface CreateOfferInput {
  targetItemId: string;
  offeredItemId: string;
  cashTopUp?: number;
  message?: string | null;
}

export async function createOffer(db: Db, userId: string, input: CreateOfferInput): Promise<Result<FullOffer>> {
  const cash = Math.round(input.cashTopUp ?? 0);
  if (Math.abs(cash) > MAX_CASH) throw badRequest("Пул миқдори жуда катта");
  if (input.targetItemId === input.offeredItemId) throw badRequest("Буюмни ўзига алмашиб бўлмайди");

  const [target, offered] = await Promise.all([
    db.item.findUnique({ where: { id: input.targetItemId } }),
    db.item.findUnique({ where: { id: input.offeredItemId } }),
  ]);
  if (!target || target.status === "DELETED") throw notFound("Буюм топилмади");
  if (!offered || offered.status === "DELETED") throw notFound("Таклиф қилинаётган буюм топилмади");
  if (target.ownerId === userId) throw badRequest("Ўз буюмингизга таклиф бериб бўлмайди");
  if (offered.ownerId !== userId) throw forbidden("Фақат ўз буюмингизни таклиф қила оласиз");
  if (target.status !== "ACTIVE") throw conflict("Бу буюм ҳозир алмашувда эмас", "item_unavailable");
  if (offered.status === "RESERVED") throw conflict("Сизнинг буюмингиз бошқа алмашувга келишилган", "item_reserved");

  const dup = await db.offer.findFirst({
    where: {
      targetItemId: target.id,
      offeredItemId: offered.id,
      status: { in: ["PENDING", "ACCEPTED"] },
    },
  });
  if (dup) throw conflict("Бу таклифни аллақачон юборгансиз", "duplicate");

  const offer = await db.offer.create({
    data: {
      targetItemId: target.id,
      offeredItemId: offered.id,
      fromUserId: userId,
      toUserId: target.ownerId,
      cashTopUp: cash,
      message: input.message?.trim() || null,
    },
    include: offerInclude,
  });
  return { value: offer, events: [{ type: "offer_new", offer }] };
}

export async function acceptOffer(db: Db, userId: string, offerId: string): Promise<Result<FullOffer>> {
  return db.$transaction(async (tx) => {
    const o = await loadOffer(tx, offerId);
    if (o.toUserId !== userId) throw forbidden("Фақат буюм эгаси таклифни қабул қила олади");
    if (o.status !== "PENDING") throw conflict("Бу таклифга аллақачон жавоб берилган", "not_pending");

    // Иккала буюм ҳам ҳали бўш эканини текшириб, банд қиламиз (бир вақтдаги сўровлардан ҳимоя).
    const t = await tx.item.updateMany({
      where: { id: o.targetItemId, ownerId: o.toUserId, status: "ACTIVE" },
      data: { status: "RESERVED" },
    });
    const f = await tx.item.updateMany({
      where: { id: o.offeredItemId, ownerId: o.fromUserId, status: { in: ["ACTIVE", "HIDDEN"] } },
      data: { status: "RESERVED" },
    });
    if (t.count !== 1 || f.count !== 1) {
      throw conflict("Буюмлардан бири энди мавжуд эмас ёки бошқа алмашувга келишилган", "item_unavailable");
    }

    const updated = await tx.offer.update({
      where: { id: o.id },
      data: { status: "ACCEPTED" },
      include: offerInclude,
    });
    const events: NotifyEvent[] = [{ type: "offer_accepted", offer: updated }];
    events.push(...(await closeOpenOffersForItems(tx, [o.targetItemId, o.offeredItemId], o.id, userId)));
    return { value: updated, events };
  });
}

export async function rejectOffer(db: Db, userId: string, offerId: string): Promise<Result<FullOffer>> {
  const o = await loadOffer(db, offerId);
  if (o.toUserId !== userId) throw forbidden("Фақат буюм эгаси таклифни рад эта олади");
  const res = await db.offer.updateMany({ where: { id: o.id, status: "PENDING" }, data: { status: "REJECTED" } });
  if (res.count !== 1) throw conflict("Бу таклифга аллақачон жавоб берилган", "not_pending");
  const updated = await loadOffer(db, o.id);
  return { value: updated, events: [{ type: "offer_rejected", offer: updated }] };
}

/** Таклиф берувчи кутилаётган таклифни, ёки исталган томон келишилган алмашувни бекор қилади. */
export async function cancelOffer(db: Db, userId: string, offerId: string): Promise<Result<FullOffer>> {
  return db.$transaction(async (tx) => {
    const o = await loadOffer(tx, offerId);
    const isFrom = o.fromUserId === userId;
    const isTo = o.toUserId === userId;
    if (!isFrom && !isTo) throw forbidden();

    if (o.status === "PENDING") {
      if (!isFrom) throw badRequest("Кутилаётган таклифни рад этиш учун «Рад этиш» тугмасидан фойдаланинг");
    } else if (o.status !== "ACCEPTED") {
      throw conflict("Бу таклифни бекор қилиб бўлмайди", "not_cancellable");
    }

    const res = await tx.offer.updateMany({
      where: { id: o.id, status: o.status },
      data: { status: "CANCELLED", fromConfirmed: false, toConfirmed: false },
    });
    if (res.count !== 1) throw conflict("Таклиф ҳолати ўзгарган, саҳифани янгиланг", "stale");

    if (o.status === "ACCEPTED") {
      await tx.item.updateMany({
        where: { id: { in: [o.targetItemId, o.offeredItemId] }, status: "RESERVED" },
        data: { status: "ACTIVE" },
      });
    }
    const updated = await loadOffer(tx, o.id);
    return { value: updated, events: [{ type: "offer_cancelled", offer: updated, by: userId }] };
  });
}

/**
 * Ҳар бир томон буюмни олганини тасдиқлайди. Иккаласи тасдиқлагач, алмашув якунланади:
 * буюмлар эгалари алмашади ва занжирга ёзилади.
 */
export async function confirmTrade(db: Db, userId: string, offerId: string): Promise<Result<FullOffer>> {
  return db.$transaction(async (tx) => {
    const o = await loadOffer(tx, offerId);
    const isFrom = o.fromUserId === userId;
    const isTo = o.toUserId === userId;
    if (!isFrom && !isTo) throw forbidden();
    if (o.status !== "ACCEPTED") throw conflict("Фақат келишилган алмашувни тасдиқлаш мумкин", "not_accepted");

    const res = await tx.offer.updateMany({
      where: { id: o.id, status: "ACCEPTED" },
      data: isFrom ? { fromConfirmed: true } : { toConfirmed: true },
    });
    if (res.count !== 1) throw conflict("Таклиф ҳолати ўзгарган, саҳифани янгиланг", "stale");

    const fresh = await loadOffer(tx, o.id);
    if (!(fresh.fromConfirmed && fresh.toConfirmed)) {
      return { value: fresh, events: [{ type: "offer_confirmed_by_one", offer: fresh, by: userId }] };
    }

    // Иккала томон тасдиқлади: эгаларни алмаштирамиз.
    await tx.item.update({
      where: { id: o.offeredItemId },
      data: { ownerId: o.toUserId, status: "HIDDEN" },
    });
    await tx.item.update({
      where: { id: o.targetItemId },
      data: { ownerId: o.fromUserId, status: "HIDDEN" },
    });
    await tx.trade.create({
      data: {
        offerId: o.id,
        userAId: o.fromUserId,
        userBId: o.toUserId,
        itemAId: o.offeredItemId,
        itemBId: o.targetItemId,
        cashTopUp: o.cashTopUp,
      },
    });
    const done = await tx.offer.update({
      where: { id: o.id },
      data: { status: "COMPLETED" },
      include: offerInclude,
    });
    return { value: done, events: [{ type: "trade_completed", offer: done }] };
  });
}

export async function sendMessage(db: Db, userId: string, offerId: string, text: string) {
  const o = await loadOffer(db, offerId);
  if (o.fromUserId !== userId && o.toUserId !== userId) throw forbidden();
  if (o.status === "REJECTED" || o.status === "CANCELLED") {
    throw conflict("Ёпилган таклифга хабар ёзиб бўлмайди", "closed");
  }
  const clean = text.trim();
  if (!clean) throw badRequest("Хабар бўш");
  const message = await db.message.create({ data: { offerId, senderId: userId, text: clean.slice(0, 2000) } });
  return { value: message, events: [{ type: "message", offer: o, message }] as NotifyEvent[] };
}

/** Буюм яширилганда ёки ўчирилганда унга келган очиқ таклифларни ёпади. */
export async function closeOffersForWithdrawnItem(db: Db, userId: string, itemId: string, deleting: boolean) {
  return db.$transaction(async (tx) => {
    const item = await tx.item.findUnique({ where: { id: itemId } });
    if (!item || item.status === "DELETED") throw notFound("Буюм топилмади");
    if (item.ownerId !== userId) throw forbidden();
    if (item.status === "RESERVED") {
      throw conflict("Келишилган алмашувдаги буюмни ўзгартириб бўлмайди. Аввал алмашувни бекор қилинг.", "item_reserved");
    }
    let events: NotifyEvent[];
    if (deleting) {
      events = await closeOpenOffersForItems(tx, [itemId], null, userId);
    } else {
      // Яширилган буюмга келган таклифлар рад этилади, лекин у ўзи таклиф қилинган жойларда қолади.
      const asTarget = await tx.offer.findMany({ where: { status: "PENDING", targetItemId: itemId } });
      events = [];
      for (const o of asTarget) {
        const upd = await tx.offer.update({ where: { id: o.id }, data: { status: "REJECTED" }, include: offerInclude });
        events.push({ type: "offer_rejected", offer: upd, auto: true });
      }
    }
    const updated = await tx.item.update({
      where: { id: itemId },
      data: { status: deleting ? "DELETED" : "HIDDEN" },
      include: { owner: true },
    });
    return { value: updated, events };
  });
}
