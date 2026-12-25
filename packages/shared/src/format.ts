import { CATEGORIES, isPricedKind } from "./constants";
import { makeT, translate, type Lang, type TKey } from "./i18n";

/** 1500000 -> "1 500 000 сўм" (валюта номи тилга қараб). */
export function formatSum(amount: number, lang: Lang): string {
  const abs = Math.abs(Math.round(amount));
  const sep = lang === "en" || lang === "zh" ? "," : " ";
  const s = abs.toString().replace(/\B(?=(\d{3})+(?!\d))/g, sep);
  return `${s} ${translate(lang, "money.currency")}`;
}

function groupDigits(n: number, lang: Lang): string {
  const sep = lang === "en" || lang === "zh" ? "," : " ";
  return Math.abs(Math.round(n)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, sep);
}

/**
 * Эълон нархи одамга тушунарли қилиб: «1 500 000 сўм», «$300», «$300 / ойига», «Келишилади».
 * Нархсиз турлар (алмашув, текин) учун null.
 */
export function formatPrice(
  it: { kind: string; price: number | null; currency: string | null; negotiable: boolean; rentPeriod: string | null },
  lang: Lang,
): string | null {
  if (it.kind !== "sale" && it.kind !== "rent") return null;
  let s: string;
  if (it.price == null) s = translate(lang, "price.negotiable");
  else if (it.currency === "USD") s = `$${groupDigits(it.price, lang)}`;
  else s = `${groupDigits(it.price, lang)} ${translate(lang, "money.currency")}`;
  if (it.kind === "rent" && it.rentPeriod && it.price != null) s += ` / ${translate(lang, `rent.per.${it.rentPeriod}` as TKey)}`;
  return s;
}

/** Нарх ёнидаги кичик ёзув: «савдолашса бўлади» (нарх бор, лекин келишиш мумкин). */
export function priceNote(it: { price: number | null; negotiable: boolean }, lang: Lang): string | null {
  return it.price != null && it.negotiable ? translate(lang, "price.bargain") : null;
}

/** Эълон тури белгиси: «💰 Сотилади», «🔑 Ижара», «🎁 Текин», «🔄 Алмашув». */
export function kindLabel(kind: string, lang: Lang): string {
  return translate(lang, `kind.${kind}` as TKey);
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

/** Эълон саҳифасининг номи (браузер варағи, қидирув): турига қараб «алмашиш», «текинга», «сотилади» ёки «ижарага». */
export function itemPageTitle(kind: string, lang: Lang, params: { title: string; place: string }): string {
  return translate(lang, isPricedKind(kind) || kind === "free" ? (`seo.itemTitle.${kind}` as TKey) : "seo.itemTitle", params);
}

/** Тавсифсиз эълоннинг қидирувдаги қисқа матни (турига мос). */
export function itemPageFallback(kind: string, lang: Lang, place: string): string {
  return translate(lang, isPricedKind(kind) || kind === "free" ? (`seo.itemFallback.${kind}` as TKey) : "seo.itemFallback", { place });
}

/** Сана Тошкент вақти билан (UTC+5, ёзги вақт йўқ): «14.12.2026». Intl'га боғлиқ эмас, телефонда ҳам бир хил. */
export function tashkentDay(d: Date | string): string {
  const x = new Date(new Date(d).getTime() + 5 * 3_600_000);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(x.getUTCDate())}.${p(x.getUTCMonth() + 1)}.${x.getUTCFullYear()}`;
}

/**
 * Кўрувчига кўрсатиладиган эълон матни: бошқа одамнинг эълони бўлса ва таржимаси бўлса — таржима,
 * акс ҳолда асл матн. Эгаси ўз эълонини доим асл ҳолида кўради.
 */
export function itemText(
  item: { title: string; description: string; owner: { id: string }; tr?: { title: string; description: string } },
  meId?: string | null,
): { title: string; description: string; translated: boolean } {
  if (item.tr && item.owner.id !== meId) return { title: item.tr.title, description: item.tr.description, translated: true };
  return { title: item.title, description: item.description, translated: false };
}

/** Таржима манбаи тилининг номи кўрувчи тилида (ўзбек кирилл/лотин — иккаласи ҳам «ўзбек»); номаълум бўлса null. */
export function sourceLangKey(from: string | null | undefined): "tr.lang.uz" | "tr.lang.ru" | "tr.lang.en" | "tr.lang.zh" | null {
  if (from === "uz" || from === "oz") return "tr.lang.uz";
  if (from === "ru" || from === "en" || from === "zh") return `tr.lang.${from}`;
  return null;
}

/** Сақланган қидирув («Хабар бер») қисқа номи: «велосипед» · 🚗 Транспорт · Тошкент шаҳри. */
export function searchLabel(s: { q: string; category: string | null; cities: string[]; free: boolean; kind?: string | null }, lang: Lang): string {
  const parts: string[] = [];
  if (s.q.trim()) parts.push(`«${s.q.trim()}»`);
  if (s.free) parts.push(translate(lang, "free.tile" as TKey));
  else if (s.kind && s.kind !== "free") parts.push(kindLabel(s.kind, lang));
  if (s.category) parts.push(categoryLabel(s.category, lang));
  if (s.cities.length) parts.push(s.cities.map((c) => regionLabel(c, lang)).join(", "));
  return parts.length ? parts.join(" · ") : translate(lang, "alerts.everything" as TKey);
}
