import type { Item, Lang, Page } from "@obmen/shared";
import { feedKey, feedParams, parseFeed, type FeedBase } from "./feed";
import { serverApi } from "./seo";

export type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/** Сайт серверида олинган биринчи саҳифа ва у қайси тил ҳамда танлов учунлиги. */
export interface InitialFeed {
  key: string;
  page: Page<Item>;
}

/**
 * Биринчи эълонлар серверда, кўрувчининг тилида олинади: Google ва AI'лар уларни HTML'да тайёр кўради.
 * Қидирув ва нарх бўйича танловни браузернинг ўзи юклайди (ҳар бир ёзилган сўз учун серверда кеш йиғилмасин).
 */
export async function initialFeed(search: SearchParams, lang: Lang, base: FeedBase = {}): Promise<InitialFeed | null> {
  const sp = await search;
  const f = parseFeed({ get: (name) => { const v = sp[name]; return (Array.isArray(v) ? v[0] : v) ?? null; } }, base);
  if (f.q || f.price || f.districts.length || f.cities.length > 1) return null;
  const page = await serverApi<Page<Item>>(`/items?${new URLSearchParams({ limit: "24", ...feedParams(f) })}`, 60, lang);
  return page && { key: feedKey(f, lang), page };
}
