import type { Prisma } from "@prisma/client";
import { LANGS, type Lang } from "@obmen/shared";
import { escapeLike, scriptVariants } from "../lib/translit";
import type { StoredTranslations } from "./translator";

/**
 * Матн бўйича қидирув қоидаси — битта жойда: сайт рўйхати, ёзиш пайтидаги таклифлар ва «Хабар бер» шундан фойдаланади.
 * Одам сайтда эълоннинг таржимасини кўради, шунинг учун асл матндан ташқари ҳамма тилдаги номлардан
 * ва кўрувчи тилидаги тавсифдан ҳам қидирилади. Кирилл/лотин фарқ қилмайди: «telefon» ҳам «телефон»ни топади.
 */
const like = { mode: "insensitive" as const };

/** Рўйхат учун: сўз номида (ҳар қандай тилда), тавсифида ёки «нимага алмашади»да бор. */
export function textWhere(q: string, lang: Lang | null): Prisma.ItemWhereInput[] {
  return scriptVariants(q)
    .map(escapeLike)
    .flatMap((v) => [
      { title: { contains: v, ...like } },
      { description: { contains: v, ...like } },
      { wants: { contains: v, ...like } },
      ...LANGS.map((l) => ({ translations: { path: [l, "title"], string_contains: v, ...like } })),
      ...(lang ? [{ translations: { path: [lang, "description"], string_contains: v, ...like } }] : []),
    ]);
}

/** Таклифлар учун: ном (ҳар қандай тилда) шу ҳарфлардан бошланади. */
export function titleStartsWhere(q: string): Prisma.ItemWhereInput[] {
  return scriptVariants(q)
    .map(escapeLike)
    .flatMap((v) => [
      { title: { startsWith: v, ...like } },
      ...LANGS.map((l) => ({ translations: { path: [l, "title"], string_starts_with: v, ...like } })),
    ]);
}

/** Таклифлар учун: ном ичидаги бирор сўз шу ҳарфлардан бошланади. */
export function titleWordWhere(q: string): Prisma.ItemWhereInput[] {
  return scriptVariants(q)
    .map(escapeLike)
    .flatMap((v) => [
      { title: { contains: ` ${v}`, ...like } },
      ...LANGS.map((l) => ({ translations: { path: [l, "title"], string_contains: ` ${v}`, ...like } })),
    ]);
}

/** `textWhere` билан бир хил қоида, базадан ўқилган битта эълон учун. */
export function textMatches(q: string, it: { title: string; description: string; wants: string | null; translations?: unknown }, lang: Lang | null): boolean {
  const tr = (it.translations && typeof it.translations === "object" ? it.translations : {}) as StoredTranslations;
  const hay = [it.title, it.description, it.wants, ...LANGS.map((l) => tr[l]?.title), lang ? tr[lang]?.description : ""].filter(Boolean).join("\n").toLowerCase();
  return scriptVariants(q).some((v) => hay.includes(v));
}
