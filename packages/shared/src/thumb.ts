/** Кичик расм ўлчамлари: рўйхат карточкаси ва майда белгилар учун. Сервер фақат шуларни тайёрлайди. */
export const THUMB = { card: 640, small: 160 } as const;
export type ThumbWidth = (typeof THUMB)[keyof typeof THUMB];

const DB_PHOTO = /\/photos\/[a-f0-9]{32}\.jpg$/;

/**
 * Рўйхатда тўлиқ (1600px) расм ўрнига кичиги: `/photos/x.jpg?w=640`. Бошқа жойдаги расмлар (эски ёки
 * бегона манзиллар) ўзгармайди. Эски сервер `w` ни билмаса, шунчаки тўлиқ расмни беради.
 */
export function thumb(url: string, w: ThumbWidth): string {
  return DB_PHOTO.test(url) ? `${url}?w=${w}` : url;
}
