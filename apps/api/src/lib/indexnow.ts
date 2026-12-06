import { INDEXNOW_KEY } from "@obmen/shared";

/**
 * IndexNow: янги, ўзгарган ёки ўчирилган эълон ҳақида Bing ва Яндексга дарҳол хабар беради.
 * Шунда эълон қидирувга кунлар эмас, соатлар ичида тушади (Google IndexNow'ни ишлатмайди — унга sitemap бор).
 * Манзиллар йиғилиб, бир дақиқада бир марта юборилади.
 */
export interface IndexNow {
  /** Эълон саҳифасини навбатга қўйиш. */
  item(id: string): void;
  /** Навбатдагиларни ҳозироқ юбориш (тестлар ва сервер ёпилиши учун). */
  flush(): Promise<void>;
}

export const noIndexNow: IndexNow = { item() {}, async flush() {} };

const ENDPOINT = "https://api.indexnow.org/indexnow";

/** Фақат ҳақиқий сайтда (https, localhost эмас) ёқилади. */
export function indexNowEnabled(webUrl: string): boolean {
  try {
    const u = new URL(webUrl);
    return u.protocol === "https:" && !/^(localhost|127\.|0\.0\.0\.0|\[?::1)/.test(u.hostname);
  } catch {
    return false;
  }
}

export function indexNow(
  webUrl: string,
  onError: (e: unknown) => void,
  { fetchFn = fetch, delayMs = 60_000 }: { fetchFn?: typeof fetch; delayMs?: number } = {},
): IndexNow {
  const base = webUrl.replace(/\/$/, "");
  const host = new URL(base).hostname;
  const queue = new Set<string>();
  let timer: NodeJS.Timeout | null = null;

  async function flush() {
    if (timer) clearTimeout(timer);
    timer = null;
    if (!queue.size) return;
    const urlList = [...queue].slice(0, 10_000);
    queue.clear();
    try {
      const r = await fetchFn(ENDPOINT, {
        method: "POST",
        headers: { "content-type": "application/json; charset=utf-8" },
        body: JSON.stringify({ host, key: INDEXNOW_KEY, keyLocation: `${base}/${INDEXNOW_KEY}.txt`, urlList }),
        signal: AbortSignal.timeout(15_000),
      });
      // 200/202 — қабул қилинди. Бошқа жавоблар фақат логга ёзилади: сайт ишига таъсир қилмайди.
      if (r.status !== 200 && r.status !== 202) onError(new Error(`IndexNow ${r.status}`));
    } catch (e) {
      onError(e);
    }
  }

  return {
    item(id) {
      queue.add(`${base}/items/${id}`);
      if (!timer) {
        timer = setTimeout(() => void flush(), delayMs);
        timer.unref?.();
      }
    },
    flush,
  };
}
