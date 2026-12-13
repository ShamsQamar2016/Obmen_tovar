import type { Prisma, ReportReason, User } from "@prisma/client";
import type { Db } from "../lib/db";
import { blockedUsers } from "../lib/auth";
import { badRequest, conflict, notFound } from "../lib/errors";
import { offerInclude } from "../lib/serialize";
import type { NotifyEvent, ReportFull } from "../telegram/notifier";
import { closeOpenOffersForItems, releaseReserved } from "./offers";

type Tx = Prisma.TransactionClient;

/*
 * Модерация: эълонни олиб ташлаш, фойдаланувчини блоклаш, шарҳни ўчириш ва шикоятлар.
 */

/**
 * Буюмларни муомаладан чиқаради: очиқ таклифлар ёпилади, келишилган алмашувлар бекор қилинади
 * (иккинчи томоннинг буюми бўшатилади), буюм ҳолати status га ўтади.
 */
export async function withdrawItems(
  tx: Tx,
  itemIds: string[],
  status: "HIDDEN" | "REMOVED" | "PENDING",
  actorId: string,
  /** Эгаси ҳисобини ўчиряпти: шерикка бошқача хабар боради. */
  leftUserId?: string,
): Promise<NotifyEvent[]> {
  if (!itemIds.length) return [];
  // Эгаси ўзи ҳисобини ўчирса — «олиб қўйди»; админ/AI ёки текширув — «сайтда йўқ».
  const reason = leftUserId ? "withdrawn" : "removed";
  const events = await closeOpenOffersForItems(tx, itemIds, null, actorId, reason);
  const accepted = await tx.offer.findMany({
    where: { status: "ACCEPTED", OR: [{ targetItemId: { in: itemIds } }, { offeredItemId: { in: itemIds } }] },
  });
  for (const o of accepted) {
    await tx.offer.update({ where: { id: o.id }, data: { status: "CANCELLED", fromConfirmed: false, toConfirmed: false, closeReason: reason } });
    await releaseReserved(tx, o, itemIds);
    events.push({
      type: "offer_moderated",
      offer: await tx.offer.findUniqueOrThrow({ where: { id: o.id }, include: offerInclude }),
      leftUserId,
      withdrawnIds: itemIds,
    });
  }
  await tx.item.updateMany({ where: { id: { in: itemIds } }, data: { status } });
  return events;
}

export async function removeItem(db: Db, adminId: string, itemId: string, reason?: string): Promise<NotifyEvent[]> {
  return db.$transaction(async (tx) => {
    const item = await tx.item.findUnique({ where: { id: itemId } });
    if (!item || item.status === "DELETED") throw notFound("err.itemNotFound");
    if (item.status === "REMOVED") return [];
    // Сабаб берилмаса (админ олиб ташлади) — очиқ шикоятдаги сабаб, эгасига айтилади.
    reason ??= (await tx.report.findFirst({ where: { itemId, status: "OPEN" }, orderBy: { createdAt: "asc" } }))?.reason;
    const events = await withdrawItems(tx, [itemId], "REMOVED", adminId);
    // Ҳал бўлган шикоятлар ёпилади.
    await tx.report.updateMany({ where: { itemId, status: "OPEN" }, data: { status: "RESOLVED", resolvedAt: new Date() } });
    const updated = await tx.item.findUniqueOrThrow({ where: { id: itemId }, include: { owner: true } });
    events.push({ type: "item_removed", item: updated, reason });
    return events;
  });
}

/**
 * Эълонни админ рухсатига қўяди (масалан, диний адабиёт): бошқалар кўрмайди, очиқ таклифлар ёпилади.
 * Админларга шикоят (тизимдан) кетади, эгасига — «текширувга юборилди» хабари.
 * Админ ўзи тасдиқлаган ва матни ўзгармаган эълонга тегилмайди.
 */
export async function holdForApproval(db: Db, admins: User[], itemId: string, note: string): Promise<NotifyEvent[]> {
  const events = await db.$transaction(async (tx) => {
    const item = await tx.item.findUnique({ where: { id: itemId } });
    if (!item || !["ACTIVE", "HIDDEN"].includes(item.status) || item.approvedAt) return null;
    const out = await withdrawItems(tx, [itemId], "PENDING", item.ownerId);
    const updated = await tx.item.findUniqueOrThrow({ where: { id: itemId }, include: { owner: true } });
    out.push({ type: "item_pending", item: updated });
    return out;
  });
  if (!events) return [];
  const report = await upsertSystemReport(db, itemId, "OTHER", note);
  if (report && admins.length) events.push({ type: "report_new", admins, report });
  return events;
}

/** Админ «Текширувда» эълонни тасдиқлайди: ҳаммага кўринади, эгасига хабар боради. */
export async function approveItem(db: Db, itemId: string): Promise<NotifyEvent[]> {
  const item = await db.item.findUnique({ where: { id: itemId } });
  if (!item || item.status !== "PENDING") throw notFound("err.itemNotFound");
  const updated = await db.item.update({
    where: { id: itemId },
    data: { status: "ACTIVE", approvedAt: new Date() },
    include: { owner: true },
  });
  await db.report.updateMany({ where: { itemId, status: "OPEN" }, data: { status: "RESOLVED", resolvedAt: new Date() } });
  return [{ type: "item_approved", item: updated }];
}

/**
 * Тизим (AI ёки автоматик текширув) шикояти: шу эълонга очиғи бўлса — янгиланади (null қайтади),
 * бўлмаса — янгиси яратилади.
 */
export async function upsertSystemReport(db: Db, itemId: string, reason: ReportReason, text: string): Promise<ReportFull | null> {
  const item = await db.item.findUniqueOrThrow({ where: { id: itemId } });
  const existing = await db.report.findFirst({ where: { reporterId: null, itemId, status: "OPEN" } });
  if (existing) {
    await db.report.update({ where: { id: existing.id }, data: { reason, text: text.slice(0, 500) } });
    return null;
  }
  return db.report.create({
    data: { reporterId: null, targetId: item.ownerId, itemId, reason, text: text.slice(0, 500) },
    include: reportInclude,
  });
}

/** Олиб ташланган эълонни қайтаради (эгаси яшириб қўйган ҳолатда — ўзи қайта ёқади). */
export async function restoreItem(db: Db, itemId: string) {
  const item = await db.item.findUnique({ where: { id: itemId } });
  if (!item || item.status !== "REMOVED") throw notFound("err.itemNotFound");
  await db.item.update({ where: { id: itemId }, data: { status: "HIDDEN" } });
}

export async function setBlocked(db: Db, adminId: string, userId: string, blocked: boolean): Promise<NotifyEvent[]> {
  if (userId === adminId) throw badRequest("err.cannotBlockSelf");
  const events = await db.$transaction(async (tx) => {
    const u = await tx.user.findUnique({ where: { id: userId } });
    if (!u) throw notFound("err.userNotFound");
    await tx.user.update({ where: { id: userId }, data: { isBlocked: blocked, blockedAt: blocked ? new Date() : null } });
    if (!blocked) return [];
    const items = await tx.item.findMany({ where: { ownerId: userId, status: { in: ["ACTIVE", "RESERVED"] } }, select: { id: true } });
    return withdrawItems(tx, items.map((i) => i.id), "HIDDEN", adminId);
  });
  if (blocked) blockedUsers.add(userId);
  else blockedUsers.delete(userId);
  return events;
}

export async function deleteReview(db: Db, reviewId: string) {
  const r = await db.review.findUnique({ where: { id: reviewId } });
  if (!r) throw notFound();
  await db.$transaction([
    db.report.updateMany({ where: { reviewId, status: "OPEN" }, data: { status: "RESOLVED", resolvedAt: new Date() } }),
    db.review.delete({ where: { id: reviewId } }),
  ]);
}

export const reportInclude = { reporter: true, target: true, item: true, review: true } as const;

/** Шикоят: эълон, фойдаланувчи ёки шарҳ устидан. Бир одам бир нарса устидан битта очиқ шикоят қолдиради. */
export async function createReport(
  db: Db,
  reporterId: string,
  input: { itemId?: string; userId?: string; reviewId?: string; reason: ReportReason; text: string | null },
): Promise<{ report: ReportFull; created: boolean }> {
  let targetId: string;
  if (input.itemId) {
    const item = await db.item.findUnique({ where: { id: input.itemId } });
    if (!item || item.status === "DELETED") throw notFound("err.itemNotFound");
    targetId = item.ownerId;
  } else if (input.reviewId) {
    const review = await db.review.findUnique({ where: { id: input.reviewId } });
    if (!review) throw notFound();
    targetId = review.authorId;
  } else if (input.userId) {
    const u = await db.user.findUnique({ where: { id: input.userId } });
    if (!u) throw notFound("err.userNotFound");
    targetId = u.id;
  } else {
    throw badRequest("err.validation", "validation", { field: "target" });
  }
  if (targetId === reporterId) throw conflict("err.reportSelf", "report_self");

  const where = {
    reporterId,
    status: "OPEN" as const,
    itemId: input.itemId ?? null,
    reviewId: input.reviewId ?? null,
    ...(input.itemId || input.reviewId ? {} : { targetId }),
  };
  const existing = await db.report.findFirst({ where });
  if (existing) {
    const report = await db.report.update({ where: { id: existing.id }, data: { reason: input.reason, text: input.text }, include: reportInclude });
    return { report, created: false };
  }
  const report = await db.report.create({
    data: { reporterId, targetId, itemId: input.itemId ?? null, reviewId: input.reviewId ?? null, reason: input.reason, text: input.text },
    include: reportInclude,
  });
  return { report, created: true };
}

export async function stats(db: Db) {
  const weekAgo = new Date(Date.now() - 7 * 24 * 3600 * 1000);
  const [users, usersWeek, blocked, items, trades, tradesWeek, openReports, openFeedback] = await Promise.all([
    db.user.count(),
    db.user.count({ where: { createdAt: { gt: weekAgo } } }),
    db.user.count({ where: { isBlocked: true } }),
    db.item.count({ where: { status: "ACTIVE" } }),
    db.trade.count(),
    db.trade.count({ where: { createdAt: { gt: weekAgo } } }),
    db.report.count({ where: { status: "OPEN" } }),
    db.feedback.count({ where: { status: "OPEN" } }),
  ]);
  return { users, usersWeek, blocked, items, trades, tradesWeek, openReports, openFeedback };
}

export function adminUserView(u: User & { _count?: { items: number } }) {
  return {
    id: u.id,
    name: u.name,
    telegramUsername: u.telegramUsername,
    telegramLinked: u.telegramId !== null,
    email: u.email,
    phone: u.phone,
    isBlocked: u.isBlocked,
    createdAt: u.createdAt.toISOString(),
    itemsCount: u._count?.items ?? 0,
  };
}
