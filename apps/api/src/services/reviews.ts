import type { Review, User } from "@prisma/client";
import { MAX_REVIEW_TEXT, type RatingSummary } from "@obmen/shared";
import type { Db } from "../lib/db";
import { conflict, forbidden, notFound } from "../lib/errors";
import { offerInclude } from "../lib/serialize";
import type { NotifyEvent } from "../telegram/notifier";

export type ReviewWithAuthor = Review & { author: User };

/**
 * Алмашув якунлангандан кейин томонлардан бири шеригига баҳо қўяди ёки аввалги баҳосини ўзгартиради.
 * Хабарнома фақат биринчи марта юборилади (ўзгартиришда шеригини безовта қилмаймиз).
 */
export async function upsertReview(
  db: Db,
  authorId: string,
  offerId: string,
  input: { rating: number; text?: string | null },
): Promise<{ value: ReviewWithAuthor; events: NotifyEvent[] }> {
  const offer = await db.offer.findUnique({ where: { id: offerId }, include: { ...offerInclude, trade: true } });
  if (!offer) throw notFound("err.offerNotFound");
  if (offer.fromUserId !== authorId && offer.toUserId !== authorId) throw forbidden();
  if (offer.status !== "COMPLETED" || !offer.trade) throw conflict("err.reviewNotAllowed", "not_completed");

  const targetId = offer.fromUserId === authorId ? offer.toUserId : offer.fromUserId;
  const rating = Math.round(input.rating);
  const text = input.text?.trim().slice(0, MAX_REVIEW_TEXT) || null;
  const key = { tradeId_authorId: { tradeId: offer.trade.id, authorId } };

  const existed = await db.review.findUnique({ where: key, select: { id: true } });
  const review = await db.review.upsert({
    where: key,
    create: { tradeId: offer.trade.id, authorId, targetId, rating, text },
    update: { rating, text },
    include: { author: true },
  });
  const { trade: _trade, ...full } = offer;
  const events: NotifyEvent[] = existed ? [] : [{ type: "review_new", offer: full, review }];
  return { value: review, events };
}

/** Фойдаланувчининг ўртача баҳоси ва баҳолар сони. */
export async function ratingOf(db: Db, userId: string): Promise<RatingSummary> {
  const agg = await db.review.aggregate({ where: { targetId: userId }, _avg: { rating: true }, _count: true });
  const avg = agg._avg.rating;
  return { avg: avg === null ? null : Math.round(avg * 10) / 10, count: agg._count };
}
