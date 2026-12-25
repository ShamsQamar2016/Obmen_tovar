import { DEFAULT_LANG, isLang, LANGS, translate, type Item, type Lang } from "@obmen/shared";
import type { Metadata } from "next";
import { cookies, headers } from "next/headers";
import { calm } from "./calm";
import { LANG_COOKIE, LANG_HEADER } from "./lang-cookie";

// Ўз серверимизда сайт API'га ички тармоқ орқали уланади (API_INTERNAL_URL); бўлмаса — браузердаги манзил.
const rawApi = (process.env.API_INTERNAL_URL || process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").trim().replace(/\/$/, "");
const API_URL = /^https?:\/\//.test(rawApi) ? rawApi : `https://${rawApi}`;

/** Сайтнинг асосий (канон) манзили. Домен ўзгарса — Render'да SITE_URL ни алмаштириш кифоя. */
export const SITE_URL = (process.env.SITE_URL || "https://almashaman.uz").trim().replace(/\/$/, "");

/** Синов нусхаси (SITE_PREVIEW=1): қидирув тизимлари уни кўрсатмайди. Ҳақиқий сайтда бу ўзгарувчи йўқ. */
export const PREVIEW = process.env.SITE_PREVIEW === "1";

/** Тил: URL'даги ?lang= (middleware ўтказади) → cookie → ўзбекча (кирилл). */
export async function currentLang(): Promise<Lang> {
  const fromUrl = (await headers()).get(LANG_HEADER);
  if (isLang(fromUrl)) return fromUrl;
  const fromCookie = (await cookies()).get(LANG_COOKIE)?.value;
  if (isLang(fromCookie)) return fromCookie;
  return DEFAULT_LANG;
}

/** Қидирув тизимлари учун ҳар бир тилнинг ўз манзили: ўзбекча (кирилл) — асосий, қолганлари ?lang=. */
export function langUrl(path: string, lang: Lang): string {
  return lang === DEFAULT_LANG ? `${SITE_URL}${path}` : `${SITE_URL}${path}${path.includes("?") ? "&" : "?"}lang=${lang}`;
}

const HREFLANG: Record<Lang, string> = { uz: "uz-Cyrl", oz: "uz-Latn", ru: "ru", en: "en", zh: "zh-Hans" };

/** Бир саҳифанинг ҳамма тилдаги манзиллари (hreflang → URL). */
export function langAlternates(path: string): Record<string, string> {
  const languages: Record<string, string> = { "x-default": langUrl(path, DEFAULT_LANG) };
  for (const l of LANGS) languages[HREFLANG[l]] = langUrl(path, l);
  return languages;
}

/** canonical + hreflang (бир саҳифанинг бошқа тилдаги нусхалари). */
export function alternates(path: string, lang: Lang): Metadata["alternates"] {
  return { canonical: langUrl(path, lang), languages: langAlternates(path) };
}

/** Сайт сервери API'дан маълумот олади (кеш билан). Хато бўлса null — саҳифа браузерда ўзи юклайди. */
export async function serverApi<T>(path: string, revalidate = 60, lang?: Lang): Promise<T | null> {
  try {
    const res = await fetch(`${API_URL}${path}`, {
      // Тил берилса — эълон таржимаси шу тилда келади (кеш ҳам тил бўйича алоҳида).
      headers: { "x-no-view": "1", ...(lang ? { "accept-language": lang } : {}) },
      next: { revalidate },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export const t: typeof translate = (...args) => calm(translate(...args));

/** Ҳавола юборилганда (Telegram, Facebook...) чиқадиган умумий расм. */
export const DEFAULT_OG_IMAGES = [{ url: "/og-v4.jpg", width: 1200, height: 630, alt: "Almashaman" }];

/** Эълон тавсифидан қисқа матн (meta description учун). */
export function snippet(text: string, max = 160): string {
  const s = text.replace(/\s+/g, " ").trim();
  return s.length > max ? `${s.slice(0, max - 1).trimEnd()}…` : s;
}

export function jsonLd(data: unknown) {
  // "</script>" матнда бўлса ҳам скрипт бузилмасин.
  return { __html: JSON.stringify(data).replace(/</g, "\\u003c") };
}

export type { Item };
