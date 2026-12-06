import type { TKey } from "./i18n";
import type { Offer, OfferStatus } from "./types";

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
