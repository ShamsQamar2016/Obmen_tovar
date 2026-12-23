import type { Prisma } from "@prisma/client";
import { isFreeOnlyCategory, isPricedKind } from "@obmen/shared";
import type { Db } from "../lib/db";
import { badRequest, conflict, forbidden, notFound } from "../lib/errors";
import { offerInclude } from "../lib/serialize";
import type { CloseReason, FullOffer, NotifyEvent } from "../telegram/notifier";

type Tx = Prisma.TransactionClient;

export const MAX_CASH = 1_000_000_000;

/**
 * Бекор қилинган келишувдаги банд буюмларни бўшатади. Таклиф қилинган буюм қабулдан олдин
 * яширин бўлган бўлса, яна яширин қолади (эгаси уни ҳаммага кўрсатмаган эди).
 * keep — бу буюмларга тегилмайди (масалан, модератор уларни ўзи бошқа ҳолатга ўтказяпти).
 */
export async function releaseReserved(
  tx: Tx,
  o: { targetItemId: string; offeredItemId: string | null; offeredWasHidden: boolean },
  keep: string[] = [],
) {
  if (!keep.includes(o.targetItemId)) {
    await tx.item.updateMany({ where: { id: o.targetItemId, status: "RESERVED" }, data: { status: "ACTIVE" } });
  }
  if (o.offeredItemId && !keep.includes(o.offeredItemId)) {
    await tx.item.updateMany({
      where: { id: o.offeredItemId, status: "RESERVED" },
      data: { status: o.offeredWasHidden ? "HIDDEN" : "ACTIVE" },
    });
  }
}

export interface Result<T> {
  value: T;
  events: NotifyEvent[];
}

async function loadOffer(db: Db | Tx, id: string): Promise<FullOffer> {
  const o = await db.offer.findUnique({ where: { id }, include: offerInclude });
  if (!o) throw notFound("err.offerNotFound");
  return o;
}

/**
 * Берилган буюмлар иштирок этган бошқа очиқ таклифларни ёпади:
 * буюм "нишон" бўлса — рад этилади, буюм "таклиф қилинган" бўлса — бекор қилинади.
 */
export async function closeOpenOffersForItems(
  tx: Tx,
  itemIds: string[],
  exceptOfferId: string | null,
  actorId: string,
  reason: CloseReason,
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
      const upd = await tx.offer.update({ where: { id: o.id }, data: { status: "REJECTED", closeReason: reason }, include: offerInclude });
      events.push({ type: "offer_rejected", offer: upd, auto: true, reason });
    } else {
      const upd = await tx.offer.update({ where: { id: o.id }, data: { status: "CANCELLED", closeReason: reason }, include: offerInclude });
      events.push({ type: "offer_cancelled", offer: upd, by: actorId, auto: true, reason });
    }
  }
  return events;
}

export interface CreateOfferInput {
  targetItemId: string;
  /** Текин буюмга сўровда берилмайди. */
  offeredItemId?: string | null;
  cashTopUp?: number;
  message?: string | null;
}

export async function createOffer(db: Db, userId: string, input: CreateOfferInput): Promise<Result<FullOffer>> {
  const target = await db.item.findUnique({ where: { id: input.targetItemId } });
  if (!target || target.status === "DELETED") throw notFound("err.itemNotFound");
  if (target.ownerId === userId) throw badRequest("err.ownItem");
  if (target.free) return requestFreeItem(db, userId, target, input.message);
  // Сотув ва ижара: харидор эгасига ёзади (OLX'даги каби). Буюм таклиф қилинмайди.
  if (isPricedKind(target.kind)) return contactSeller(db, userId, target, input.message);
  if (!input.offeredItemId) throw badRequest("err.offeredItemNotFound");

  const cash = Math.round(input.cashTopUp ?? 0);
  if (Math.abs(cash) > MAX_CASH) throw badRequest("err.cashTooBig");
  if (input.targetItemId === input.offeredItemId) throw badRequest("err.sameItem");

  const offered = await db.item.findUnique({ where: { id: input.offeredItemId } });
  if (!offered || offered.status === "DELETED") throw notFound("err.offeredItemNotFound");
  if (offered.ownerId !== userId) throw forbidden("err.notYourItem");
  // Уй ҳайвонини алмашиб бўлмайди: у фақат текинга ҳадя қилинади.
  if (isFreeOnlyCategory(offered.category)) throw badRequest("err.petNotTradable", "pet_not_tradable");
  if (target.status !== "ACTIVE") throw conflict("err.itemUnavailable", "item_unavailable");
  if (offered.status === "RESERVED") throw conflict("err.yourItemReserved", "item_reserved");
  // Олиб ташланган ёки админ текширувидаги буюм таклиф қилинмайди.
  if (offered.status === "PENDING") throw conflict("err.itemPending", "item_pending");
  if (offered.status !== "ACTIVE" && offered.status !== "HIDDEN") throw conflict("err.itemUnavailable", "item_unavailable");

  const dup = await db.offer.findFirst({
    where: {
      targetItemId: target.id,
      offeredItemId: offered.id,
      status: { in: ["PENDING", "ACCEPTED"] },
    },
  });
  if (dup) throw conflict("err.duplicateOffer", "duplicate");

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

/** Текин буюмни сўраш: эвазига буюм ҳам, пул ҳам йўқ. Бир одам бир буюмни бир марта сўрайди. */
async function requestFreeItem(
  db: Db,
  userId: string,
  target: { id: string; ownerId: string; status: string },
  message: string | null | undefined,
): Promise<Result<FullOffer>> {
  if (target.status !== "ACTIVE") throw conflict("err.itemUnavailable", "item_unavailable");
  const dup = await db.offer.findFirst({
    where: { targetItemId: target.id, fromUserId: userId, status: { in: ["PENDING", "ACCEPTED"] } },
  });
  if (dup) throw conflict("err.duplicateRequest", "duplicate");
  const offer = await db.offer.create({
    data: {
      targetItemId: target.id,
      offeredItemId: null,
      fromUserId: userId,
      toUserId: target.ownerId,
      cashTopUp: 0,
      message: message?.trim() || null,
    },
    include: offerInclude,
  });
  return { value: offer, events: [{ type: "offer_new", offer }] };
}

/**
 * Сотув ёки ижара эълонининг эгасига ёзиш: харидор билан эгаси ўртасида суҳбат очилади.
 * Бир одам бир эълон бўйича битта суҳбат очади: қайта ёзса, аввалгиси қайтади (хато эмас).
 */
async function contactSeller(
  db: Db,
  userId: string,
  target: { id: string; ownerId: string; status: string },
  message: string | null | undefined,
): Promise<Result<FullOffer>> {
  if (target.status !== "ACTIVE") throw conflict("err.itemUnavailable", "item_unavailable");
  const open = await db.offer.findFirst({
    where: { targetItemId: target.id, fromUserId: userId, offeredItemId: null, status: { in: ["PENDING", "ACCEPTED"] } },
    include: offerInclude,
  });
  if (open) {
    const text = message?.trim();
    if (!text) return { value: open, events: [] };
    const msg = await db.message.create({ data: { offerId: open.id, senderId: userId, text: text.slice(0, 2000) } });
    return { value: open, events: [{ type: "message", offer: open, message: msg }] };
  }
  const offer = await db.offer.create({
    data: {
      targetItemId: target.id,
      offeredItemId: null,
      fromUserId: userId,
      toUserId: target.ownerId,
      cashTopUp: 0,
      message: message?.trim() || null,
    },
    include: offerInclude,
  });
  return { value: offer, events: [{ type: "offer_new", offer }] };
}

export async function acceptOffer(db: Db, userId: string, offerId: string): Promise<Result<FullOffer>> {
  return db.$transaction(async (tx) => {
    const o = await loadOffer(tx, offerId);
    if (o.toUserId !== userId) throw forbidden("err.onlyOwnerAccepts");
    if (o.status !== "PENDING") throw conflict("err.alreadyAnswered", "not_pending");
    // Сотув ва ижарада «қабул қилиш» йўқ: томонлар суҳбатда келишади, эгаси сотилгач эълонни ёпади.
    if (!o.offeredItemId && isPricedKind(o.targetItem.kind)) throw conflict("err.chatOnly", "chat_only");

    // Иккала буюм ҳам ҳали бўш эканини текшириб, банд қиламиз (бир вақтдаги сўровлардан ҳимоя).
    const t = await tx.item.updateMany({
      where: { id: o.targetItemId, ownerId: o.toUserId, status: "ACTIVE" },
      data: { status: "RESERVED" },
    });
    const f = o.offeredItemId
      ? await tx.item.updateMany({
          where: { id: o.offeredItemId, ownerId: o.fromUserId, status: { in: ["ACTIVE", "HIDDEN"] } },
          data: { status: "RESERVED" },
        })
      : { count: 1 };
    if (t.count !== 1 || f.count !== 1) {
      throw conflict("err.itemsUnavailable", "item_unavailable");
    }

    const updated = await tx.offer.update({
      where: { id: o.id },
      data: { status: "ACCEPTED", offeredWasHidden: o.offeredItem?.status === "HIDDEN", acceptedAt: new Date(), reminders: 0, remindedAt: null },
      include: offerInclude,
    });
    const events: NotifyEvent[] = [{ type: "offer_accepted", offer: updated }];
    const busy = o.offeredItemId ? [o.targetItemId, o.offeredItemId] : [o.targetItemId];
    events.push(...(await closeOpenOffersForItems(tx, busy, o.id, userId, "traded")));
    return { value: updated, events };
  });
}

export async function rejectOffer(db: Db, userId: string, offerId: string): Promise<Result<FullOffer>> {
  const o = await loadOffer(db, offerId);
  if (o.toUserId !== userId) throw forbidden("err.onlyOwnerRejects");
  const res = await db.offer.updateMany({ where: { id: o.id, status: "PENDING" }, data: { status: "REJECTED" } });
  if (res.count !== 1) throw conflict("err.alreadyAnswered", "not_pending");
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
      if (!isFrom) throw badRequest("err.useReject");
    } else if (o.status !== "ACCEPTED") {
      throw conflict("err.notCancellable", "not_cancellable");
    }

    const res = await tx.offer.updateMany({
      where: { id: o.id, status: o.status },
      data: { status: "CANCELLED", fromConfirmed: false, toConfirmed: false, firstConfirmedAt: null },
    });
    if (res.count !== 1) throw conflict("err.stale", "stale");

    if (o.status === "ACCEPTED") await releaseReserved(tx, o);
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
    if (o.status !== "ACCEPTED") throw conflict("err.notAccepted", "not_accepted");

    const res = await tx.offer.updateMany({
      where: { id: o.id, status: "ACCEPTED" },
      data: isFrom ? { fromConfirmed: true } : { toConfirmed: true },
    });
    if (res.count !== 1) throw conflict("err.stale", "stale");

    const fresh = await loadOffer(tx, o.id);
    if (!(fresh.fromConfirmed && fresh.toConfirmed)) {
      // Биринчи тасдиқ: шу вақтдан AUTO_COMPLETE_DAYS кун санаймиз, эслатмалар қайтадан бошланади.
      const started = fresh.firstConfirmedAt
        ? fresh
        : await tx.offer.update({ where: { id: o.id }, data: { firstConfirmedAt: new Date(), reminders: 0, remindedAt: null }, include: offerInclude });
      return { value: started, events: [{ type: "offer_confirmed_by_one", offer: started, by: userId }] };
    }
    const done = await completeTrade(tx, o);
    return { value: done, events: [{ type: "trade_completed", offer: done }] };
  });
}

/** Буюмлар эгаларини алмаштиради, занжирга ёзади ва таклифни якунлайди. */
export async function completeTrade(tx: Tx, o: { id: string; offeredItemId: string | null; targetItemId: string; fromUserId: string; toUserId: string; cashTopUp: number }) {
  if (o.offeredItemId) {
    await tx.item.update({
      where: { id: o.offeredItemId },
      data: { ownerId: o.toUserId, status: "HIDDEN", free: false },
    });
  }
  // Текин буюм янги эгасига ўтгач, оддий буюм бўлади: уни у алмашишга қўйиши мумкин.
  await tx.item.update({
    where: { id: o.targetItemId },
    data: { ownerId: o.fromUserId, status: "HIDDEN", free: false },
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
  return tx.offer.update({
    where: { id: o.id },
    data: { status: "COMPLETED", fromConfirmed: true, toConfirmed: true },
    include: offerInclude,
  });
}

export async function sendMessage(db: Db, userId: string, offerId: string, text: string) {
  const o = await loadOffer(db, offerId);
  if (o.fromUserId !== userId && o.toUserId !== userId) throw forbidden();
  if (o.status === "REJECTED" || o.status === "CANCELLED") {
    throw conflict("err.closedChat", "closed");
  }
  const clean = text.trim();
  if (!clean) throw badRequest("err.emptyMessage");
  const message = await db.message.create({ data: { offerId, senderId: userId, text: clean.slice(0, 2000) } });
  return { value: message, events: [{ type: "message", offer: o, message }] as NotifyEvent[] };
}

/**
 * Эълон тури ўзгарди: унга келган барча кутилаётган таклиф ва сўровлар рад этилади
 * (алмашув таклифи сотув эълонига, сотув суҳбати алмашув эълонига мос эмас).
 */
export async function rejectIncomingOffers(db: Db, itemId: string, reason: "notFree" | "changed"): Promise<NotifyEvent[]> {
  const open = await db.offer.findMany({ where: { targetItemId: itemId, status: "PENDING" } });
  const events: NotifyEvent[] = [];
  for (const o of open) {
    const upd = await db.offer.update({ where: { id: o.id }, data: { status: "REJECTED", closeReason: reason }, include: offerInclude });
    events.push({ type: "offer_rejected", offer: upd, auto: true, reason });
  }
  return events;
}

/** Буюм энди текин эмас: унга келган эвазисиз (буюмсиз) кутилаётган сўровлар рад этилади. */
export async function rejectFreeRequests(db: Db, itemId: string): Promise<NotifyEvent[]> {
  const open = await db.offer.findMany({ where: { targetItemId: itemId, offeredItemId: null, status: "PENDING" } });
  const events: NotifyEvent[] = [];
  for (const o of open) {
    const upd = await db.offer.update({ where: { id: o.id }, data: { status: "REJECTED", closeReason: "notFree" }, include: offerInclude });
    events.push({ type: "offer_rejected", offer: upd, auto: true, reason: "notFree" });
  }
  return events;
}

/** Буюм яширилганда ёки ўчирилганда унга келган очиқ таклифларни ёпади. */
export async function closeOffersForWithdrawnItem(db: Db, userId: string, itemId: string, deleting: boolean) {
  return db.$transaction(async (tx) => {
    const item = await tx.item.findUnique({ where: { id: itemId } });
    if (!item || item.status === "DELETED") throw notFound("err.itemNotFound");
    if (item.ownerId !== userId) throw forbidden();
    if (item.status === "RESERVED") {
      throw conflict("err.itemReserved", "item_reserved");
    }
    let events: NotifyEvent[];
    if (deleting) {
      events = await closeOpenOffersForItems(tx, [itemId], null, userId, "withdrawn");
    } else {
      // Яширилган буюмга келган таклифлар рад этилади, лекин у ўзи таклиф қилинган жойларда қолади.
      const asTarget = await tx.offer.findMany({ where: { status: "PENDING", targetItemId: itemId } });
      events = [];
      for (const o of asTarget) {
        const upd = await tx.offer.update({ where: { id: o.id }, data: { status: "REJECTED", closeReason: "withdrawn" }, include: offerInclude });
        events.push({ type: "offer_rejected", offer: upd, auto: true, reason: "withdrawn" });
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
