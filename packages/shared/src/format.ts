import { CATEGORIES } from "./constants";
import { makeT, translate, type Lang, type TKey } from "./i18n";

/** 1500000 -> "1 500 000 сўм" (валюта номи тилга қараб). */
export function formatSum(amount: number, lang: Lang): string {
  const abs = Math.abs(Math.round(amount));
  const sep = lang === "en" || lang === "zh" ? "," : " ";
  const s = abs.toString().replace(/\B(?=(\d{3})+(?!\d))/g, sep);
  return `${s} ${translate(lang, "money.currency")}`;
}

/** Таклифдаги пул қўшимчасини одамга тушунарли қилиб ёзади. */
export function describeCash(cashTopUp: number, fromName: string, toName: string, lang: Lang): string | null {
  if (!cashTopUp) return null;
  return translate(lang, "cash.adds", {
    name: cashTopUp > 0 ? fromName : toName,
    sum: formatSum(cashTopUp, lang),
  });
}

export function categoryLabel(id: string, lang: Lang): string {
  const c = CATEGORIES.find((x) => x.id === id);
  return c ? `${c.icon} ${translate(lang, `cat.${id}` as TKey)}` : id;
}

export function categoryIcon(id: string): string {
  return CATEGORIES.find((x) => x.id === id)?.icon ?? "📦";
}

/** Ҳудуд калитини номга айлантиради; эски ёки нотаниш қиймат бўлса, ўзини қайтаради. */
export function regionLabel(id: string | null | undefined, lang: Lang): string {
  if (!id) return "";
  const key = `region.${id}` as TKey;
  const s = translate(lang, key);
  return s === key ? id : s;
}

export function formatDate(iso: string, lang: Lang): string {
  const d = new Date(iso);
  const pad = (n: number) => n.toString().padStart(2, "0");
  if (lang === "zh") return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  return `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()}`;
}

export function timeAgo(iso: string, lang: Lang, now: Date = new Date()): string {
  const t = makeT(lang);
  const diff = Math.max(0, (now.getTime() - new Date(iso).getTime()) / 1000);
  if (diff < 60) return t("time.justNow");
  if (diff < 3600) return t("time.minutes", { n: Math.floor(diff / 60) });
  if (diff < 86400) return t("time.hours", { n: Math.floor(diff / 3600) });
  if (diff < 86400 * 7) return t("time.days", { n: Math.floor(diff / 86400) });
  return formatDate(iso, lang);
}

/** Сана Тошкент вақти билан (UTC+5, ёзги вақт йўқ): «14.12.2026». Intl'га боғлиқ эмас, телефонда ҳам бир хил. */
export function tashkentDay(d: Date | string): string {
  const x = new Date(new Date(d).getTime() + 5 * 3_600_000);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(x.getUTCDate())}.${p(x.getUTCMonth() + 1)}.${x.getUTCFullYear()}`;
}
