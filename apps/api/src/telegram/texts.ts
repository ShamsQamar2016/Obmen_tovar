import { DEFAULT_LANG, formatSum, isLang, makeT, type Lang, type T } from "@obmen/shared";
import type { User } from "@prisma/client";
import type { FullOffer } from "./notifier";

export function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/** Буюм номини қўштирноқ ичида (хитой тилида 「」) беради. */
export function q(s: string, lang: Lang): string {
  return lang === "zh" ? `「${esc(s)}」` : `«${esc(s)}»`;
}

export function who(u: User): string {
  return u.telegramUsername ? `${esc(u.name)} (@${esc(u.telegramUsername)})` : esc(u.name);
}

export function userLang(u: Pick<User, "lang"> | null | undefined): Lang {
  return u && isLang(u.lang) ? u.lang : DEFAULT_LANG;
}

export function tFor(u: Pick<User, "lang"> | null | undefined): { t: T; lang: Lang } {
  const lang = userLang(u);
  return { t: makeT(lang), lang };
}

/** Таклиф қилинган буюм номи; текин буюмга сўровда — «🎁 текинга». */
export function offeredQ(o: Pick<FullOffer, "offeredItem">, lang: Lang): string {
  return o.offeredItem ? q(o.offeredItem.title, lang) : makeT(lang)("bot.freeTag");
}

/** Пул қўшимчаси ҳақидаги қатор (агар бўлса); қабул қилувчи — toUser. */
export function cashLine(o: FullOffer, lang: Lang): string {
  if (!o.cashTopUp) return "";
  const t = makeT(lang);
  const sum = formatSum(Math.abs(o.cashTopUp), lang);
  return "\n" + t(o.cashTopUp > 0 ? "bot.cashFromAdds" : "bot.cashFromAsks", { name: esc(o.fromUser.name), sum });
}
