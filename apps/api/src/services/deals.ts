import type { PrismaClient } from "@prisma/client";
import type { ItemDeal } from "@obmen/shared";

/**
 * Эгасининг келишилган (ACCEPTED таклифдаги) буюмлари учун: ким «Алмашув бўлди»ни босгани.
 * Калит — буюм id; фақат `me` томонидаги буюмлар.
 */
export async function dealsOf(db: PrismaClient, me: string, itemIds?: string[]): Promise<Map<string, ItemDeal>> {
  const byItem = new Map<string, ItemDeal>();
  if (itemIds && !itemIds.length) return byItem;
  const offers = await db.offer.findMany({
    where: {
      status: "ACCEPTED",
      OR: [
        { fromUserId: me, ...(itemIds ? { offeredItemId: { in: itemIds } } : {}) },
        { toUserId: me, ...(itemIds ? { targetItemId: { in: itemIds } } : {}) },
      ],
    },
    select: { id: true, fromUserId: true, offeredItemId: true, targetItemId: true, fromConfirmed: true, toConfirmed: true },
  });
  for (const o of offers) {
    const iAmFrom = o.fromUserId === me;
    const itemId = iAmFrom ? o.offeredItemId : o.targetItemId;
    if (!itemId) continue; // текин буюмни сўраган томонда буюм йўқ
    byItem.set(itemId, {
      offerId: o.id,
      meConfirmed: iAmFrom ? o.fromConfirmed : o.toConfirmed,
      partnerConfirmed: iAmFrom ? o.toConfirmed : o.fromConfirmed,
    });
  }
  return byItem;
}
