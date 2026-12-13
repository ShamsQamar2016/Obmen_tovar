import { translate, type Lang, type TKey } from "./i18n";
import type { Item, Offer, OfferStatus } from "./types";

/** «Таклифлар» саҳифасининг ички бўлимлари (почтадагидек): фаол ва архив. */
export type OfferShelf = "active" | "archive";

export interface OfferGroup {
  key: TKey;
  offers: Offer[];
}

const SHELVES: Record<OfferShelf, { key: TKey; statuses: OfferStatus[] }[]> = {
  active: [
    { key: "offers.grpAccepted", statuses: ["ACCEPTED"] },
    { key: "offers.grpPending", statuses: ["PENDING"] },
  ],
  archive: [
    { key: "offers.grpCompleted", statuses: ["COMPLETED"] },
    { key: "offers.grpClosed", statuses: ["CANCELLED", "REJECTED"] },
  ],
};

export function offerShelf(o: Offer): OfferShelf {
  return o.status === "PENDING" || o.status === "ACCEPTED" ? "active" : "archive";
}

/** Бўлимдаги таклифлар гуруҳларга бўлинган ҳолда (бўш гуруҳлар ташлаб кетилади). Тартиб — серверники (янгиси тепада). */
export function groupOffers(list: Offer[], shelf: OfferShelf): OfferGroup[] {
  return SHELVES[shelf]
    .map((g) => ({ key: g.key, offers: list.filter((o) => g.statuses.includes(o.status)) }))
    .filter((g) => g.offers.length > 0);
}

/** Ҳолат номи: тизим ўзи ёпган таклиф «Рад этилган» эмас, «Ёпилган» деб кўринади. */
export function offerStatusKey(o: Pick<Offer, "status" | "closeReason">): TKey {
  return (o.status === "REJECTED" || o.status === "CANCELLED") && o.closeReason ? "offerStatus.CLOSED" : (`offerStatus.${o.status}` as TKey);
}

/** Ўзи ёпилган таклифда сабаб бўлган буюм: рад этилганда — нишон, бекор бўлганда — фаол бўлмай қолгани. */
function closedItem(o: Offer): Item {
  if (o.status === "REJECTED" || !o.offeredItem) return o.targetItem;
  return o.offeredItem.status !== "ACTIVE" ? o.offeredItem : o.targetItem;
}

/** ««Смартфон» бошқа алмашувга келишилгани учун бу таклиф ўзи ёпилди. Ҳеч ким рад этмади, буюмингиз ўзингизда.» */
export function closedReasonText(o: Offer, lang: Lang): string | null {
  if (!o.closeReason || (o.status !== "REJECTED" && o.status !== "CANCELLED")) return null;
  const why = translate(lang, `offer.closedWhy.${o.closeReason}` as TKey, { name: `«${closedItem(o).title}»` });
  return `${why} ${translate(lang, "offer.closedTail")}`;
}
