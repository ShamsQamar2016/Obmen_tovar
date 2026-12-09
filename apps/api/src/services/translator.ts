import { Prisma } from "@prisma/client";
import { LANGS, type ItemTranslation, type Lang } from "@obmen/shared";
import type { Db } from "../lib/db";
import { fixMixedScript, normalizeUzScript, uzScriptOf, uzTextToCyrillic, uzTextToLatin } from "../lib/translit";
import type { AiClient } from "./ai";

/** Таржима қилинадиган эълонлар: сайтда кўринадиганлари. */
const VISIBLE = ["ACTIVE", "RESERVED"] as const;
/** Шунча марта муваффақиятсиз бўлса, матн ўзгармагунча қайта уринилмайди. */
export const MAX_TR_FAILS = 3;
const SOURCE_LANGS = [...LANGS, "other"] as const;

export type StoredTranslations = Partial<Record<Lang, { title: string; description: string }>>;

const tidy = (text: string, lang: Lang) => normalizeUzScript(fixMixedScript(text.trim()), lang);

/**
 * Эълон сарлавҳаси ва тавсифини сайтнинг барча тилларига фонда таржима қилади ва базада сақлайди.
 * Сайт ва илова кўрувчининг тилидаги таржимани `tr` майдонида олади (асл матн ўзгармайди).
 * Бир вақтда фақат битта сўров: янги эълонлар ва эскиларини тўлдириш навбатма-навбат.
 */
export class ItemTranslator {
  private chain: Promise<void> = Promise.resolve();
  private queued = new Set<string>();

  constructor(private deps: { db: Db; ai: AiClient | null; onError: (e: unknown) => void }) {}

  get enabled() {
    return this.deps.ai !== null;
  }

  /** Эълонни навбатга қўяди (янги ёки матни ўзгарган). */
  queue(itemId: string) {
    if (!this.deps.ai || this.queued.has(itemId)) return;
    this.queued.add(itemId);
    this.chain = this.chain
      .then(() => this.run(itemId))
      .catch((e) => this.deps.onError(e))
      .finally(() => this.queued.delete(itemId));
  }

  /** Тестлар учун: навбат тугашини кутади. */
  async idle() {
    let last: Promise<void> | undefined;
    while (last !== this.chain) {
      last = this.chain;
      await last;
    }
  }

  /** Ҳали таржима қилинмаган эълонлардан энг янгиларини навбатга қўяди; қўйилганлар сонини қайтаради. */
  async sweep(limit = 20): Promise<number> {
    if (!this.deps.ai) return 0;
    const items = await this.deps.db.item.findMany({
      where: { status: { in: [...VISIBLE] }, translations: { equals: Prisma.DbNull }, trFails: { lt: MAX_TR_FAILS } },
      select: { id: true },
      orderBy: { createdAt: "desc" },
      take: limit,
    });
    for (const i of items) this.queue(i.id);
    return items.length;
  }

  private async run(itemId: string) {
    const { db, ai } = this.deps;
    if (!ai) return;
    const item = await db.item.findUnique({ where: { id: itemId } });
    if (!item || !VISIBLE.includes(item.status as (typeof VISIBLE)[number]) || item.translations !== null) return;
    if (item.trFails >= MAX_TR_FAILS) return;

    // Таржима пайтида эгаси матнни ўзгартирса — эски матн таржимаси ёзилмайди.
    const same = { id: item.id, title: item.title, description: item.description };
    let res;
    try {
      res = await ai.translate({ title: item.title, description: item.description });
    } catch (e) {
      await db.item.updateMany({ where: same, data: { trFails: { increment: 1 } } });
      throw e;
    }
    if (!res) {
      await db.item.updateMany({ where: same, data: { trFails: { increment: 1 } } });
      return;
    }
    let srcLang: string = SOURCE_LANGS.includes(res.sourceLang) ? res.sourceLang : "other";
    if (srcLang === "uz" || srcLang === "oz") srcLang = uzScriptOf(`${item.title} ${item.description}`);
    const translations: StoredTranslations = {};
    const put = (lang: Lang, title: string, description: string) => {
      title = tidy(title, lang).slice(0, 120);
      if (title) translations[lang] = { title, description: tidy(description, lang).slice(0, 4000) };
    };
    // AI майдонни бўш қолдирса (масалан, сарлавҳа аслида шу тилда) — асл матн қолади.
    const pick = (p: { title: string; description: string } | undefined) => ({
      title: p?.title?.trim() || item.title,
      description: item.description.trim() ? p?.description?.trim() || item.description : "",
    });

    // Ўзбекча кирилл ва лотин: матн тоза бўлса — код ўгиради (текин); аралаш тилда ёки хатолари кўп бўлса,
    // ёки бошқа тилда бўлса — AI ёзган тўғри кирилл матни олинади, лотинини код ўгиради.
    const mixed = res.mixed === true;
    const useAi = (res.uz?.title?.trim() ? true : false) && (!(srcLang === "uz" || srcLang === "oz") || mixed || res.messy === true);
    const orig = { title: item.title, description: item.description };
    const cyr = useAi ? pick(res.uz) : srcLang === "oz" ? { title: uzTextToCyrillic(orig.title), description: uzTextToCyrillic(orig.description) } : srcLang === "uz" ? orig : null;
    const lat = cyr ? (srcLang === "oz" && !useAi ? orig : { title: uzTextToLatin(cyr.title), description: uzTextToLatin(cyr.description) }) : null;
    // Асл матн ёзилган ўзбек ёзувидаги кўрувчига (аралаш бўлмаса) таржима кўрсатилмайди.
    if (cyr && !(srcLang === "uz" && !mixed)) put("uz", cyr.title, cyr.description);
    if (lat && !(srcLang === "oz" && !mixed)) put("oz", lat.title, lat.description);
    for (const lang of ["ru", "en", "zh"] as const) {
      if (lang === srcLang && !mixed) continue;
      if (res[lang]?.title?.trim() || res[lang]?.description?.trim()) {
        const p = pick(res[lang]);
        put(lang, p.title, p.description);
      }
    }
    await db.item.updateMany({ where: same, data: { translations, srcLang, trFails: 0 } });
  }
}

/** Кўрувчи тилидаги таржима: асл матн шу тилда бўлса ёки таржима асл матн билан бир хил бўлса — йўқ. */
export function pickTranslation(
  i: { title: string; description: string; translations: unknown; srcLang: string | null },
  lang: Lang | null,
): ItemTranslation | undefined {
  // Асл тилдаги кўрувчига ҳам: эълон аралаш тилда бўлса, бошқа тилдаги майдон таржимаси керак.
  if (!lang || !i.translations || typeof i.translations !== "object") return undefined;
  const t = (i.translations as StoredTranslations)[lang];
  if (!t || typeof t.title !== "string" || typeof t.description !== "string" || !t.title) return undefined;
  if (t.title === i.title && t.description === i.description) return undefined;
  return { title: t.title, description: t.description, from: i.srcLang };
}
