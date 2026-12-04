import { en } from "./en";
import { ru } from "./ru";
import { uz, type Dict, type TKey } from "./uz";
import { zh } from "./zh";

export type { Dict, TKey };

export const LANGS = ["uz", "ru", "en", "zh"] as const;
export type Lang = (typeof LANGS)[number];
export const DEFAULT_LANG: Lang = "uz";

/** Тил танлагичда кўрсатиладиган номлар (ҳар бири ўз тилида). */
export const LANG_NAMES: Record<Lang, string> = {
  uz: "Ўзбекча",
  ru: "Русский",
  en: "English",
  zh: "中文",
};

/** HTML lang атрибути учун. */
export const HTML_LANG: Record<Lang, string> = { uz: "uz-Cyrl", ru: "ru", en: "en", zh: "zh-Hans" };

const DICTS: Record<Lang, Dict> = { uz, ru, en, zh };

export function isLang(v: unknown): v is Lang {
  return typeof v === "string" && (LANGS as readonly string[]).includes(v);
}

/** "ru-RU", "zh-Hans-CN", "uz-Cyrl" каби кодлардан бизнинг тилни аниқлайди. */
export function normalizeLang(code: string | null | undefined): Lang | null {
  if (!code) return null;
  const base = code.trim().toLowerCase().split(/[-_]/)[0];
  return isLang(base) ? base : null;
}

/** Accept-Language сарлавҳасидан биринчи мос тилни олади. */
export function langFromAcceptLanguage(header: string | null | undefined, fallback: Lang = DEFAULT_LANG): Lang {
  if (!header) return fallback;
  for (const part of header.split(",")) {
    const l = normalizeLang(part.split(";")[0]);
    if (l) return l;
  }
  return fallback;
}

export type TParams = Record<string, string | number>;

export function translate(lang: Lang, key: TKey, params?: TParams): string {
  const s = DICTS[lang]?.[key] ?? uz[key] ?? key;
  if (!params) return s;
  return s.replace(/\{(\w+)\}/g, (m, k: string) => (k in params ? String(params[k]) : m));
}

export type T = (key: TKey, params?: TParams) => string;

export function makeT(lang: Lang): T {
  return (key, params) => translate(lang, key, params);
}
