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
    // Ўзбекча икки ёзув орасидаги ўгиришни код қилади (AI фақат бошқа тилларга таржима қилади).
    let srcLang: string = SOURCE_LANGS.includes(res.sourceLang) ? res.sourceLang : "other";
    if (srcLang === "uz" || srcLang === "oz") srcLang = uzScriptOf(`${item.title} ${item.description}`);
    const translations: StoredTranslations = {};
    const put = (lang: Lang, title: string, description: string) => {
      title = tidy(title, lang).slice(0, 120);
      if (title) translations[lang] = { title, description: tidy(description, lang).slice(0, 4000) };
    };
    if (srcLang === "uz") put("oz", uzTextToLatin(item.title), uzTextToLatin(item.description));
    else if (srcLang === "oz") put("uz", uzTextToCyrillic(item.title), uzTextToCyrillic(item.description));
    else if (res.uz?.title) {
      put("uz", res.uz.title, res.uz.description ?? "");
      const uz = translations.uz;
      if (uz) put("oz", uzTextToLatin(uz.title), uzTextToLatin(uz.description));
    }
    for (const lang of ["ru", "en", "zh"] as const) {
      if (lang !== srcLang && res[lang]?.title) put(lang, res[lang].title, res[lang].description ?? "");
    }
    await db.item.updateMany({ where: same, data: { translations, srcLang, trFails: 0 } });
  }
}

/** Кўрувчи тилидаги таржима: асл матн шу тилда бўлса ёки таржима асл матн билан бир хил бўлса — йўқ. */
export function pickTranslation(
  i: { title: string; description: string; translations: unknown; srcLang: string | null },
  lang: Lang | null,
): ItemTranslation | undefined {
  if (!lang || !i.translations || typeof i.translations !== "object" || i.srcLang === lang) return undefined;
  const t = (i.translations as StoredTranslations)[lang];
  if (!t || typeof t.title !== "string" || typeof t.description !== "string" || !t.title) return undefined;
  if (t.title === i.title && t.description === i.description) return undefined;
  return { title: t.title, description: t.description, from: i.srcLang };
}
