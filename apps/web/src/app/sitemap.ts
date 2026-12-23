import { CATEGORY_IDS } from "@obmen/shared";
import type { MetadataRoute } from "next";
import { freeHref, kindHref, landingHref } from "@/lib/links";
import { langAlternates, serverApi, SITE_URL } from "@/lib/seo";

/** Ҳар сафар сўралганда тайёрланади: сайт манзили (SITE_URL) ва эълонлар доим янги бўлсин. API жавоби 1 соат кешланади. */
export const dynamic = "force-dynamic";


interface SitemapData {
  items: { id: string; updatedAt: string }[];
  groups: { category: string; city: string; count: number; updatedAt: string | null }[];
  /** Текин буюми бор вилоятлар (эски API'да бўлмаслиги мумкин). */
  free?: { city: string; count: number; updatedAt: string | null }[];
  kinds?: { kind: string; count: number; updatedAt: string | null }[];
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const data = await serverApi<SitemapData>("/sitemap", 3600);
  const url = (path: string) => `${SITE_URL}${path}`;
  const latest = (list: (string | null)[]) => list.filter(Boolean).sort().at(-1) ?? undefined;

  const entries: MetadataRoute.Sitemap = [
    { url: url("/"), changeFrequency: "hourly", priority: 1, lastModified: latest(data?.items.map((i) => i.updatedAt) ?? []) },
  ];
  // Ҳар бир тоифа (эълони бўлмаса ҳам — тоифа саҳифаси доим бор).
  for (const c of CATEGORY_IDS) {
    const groups = data?.groups.filter((g) => g.category === c) ?? [];
    entries.push({ url: url(landingHref(c, "")), changeFrequency: "daily", priority: 0.8, lastModified: latest(groups.map((g) => g.updatedAt)) });
  }
  // «Текинга» (даром) саҳифаси доим бор; вилоятлари — фақат текин буюми борлари.
  entries.push({ url: url(freeHref("")), changeFrequency: "daily", priority: 0.8, lastModified: latest(data?.free?.map((g) => g.updatedAt) ?? []) });
  for (const k of ["sale", "rent"] as const) {
    const g = data?.kinds?.find((x) => x.kind === k);
    entries.push({ url: url(kindHref(k)), changeFrequency: "daily", priority: 0.8, lastModified: g?.updatedAt ?? undefined });
  }
  for (const g of data?.free ?? []) {
    entries.push({ url: url(freeHref(g.city)), changeFrequency: "daily", priority: 0.6, lastModified: g.updatedAt ?? undefined });
  }
  if (data) {
    // Эълони бор «тоифа + вилоят» ва «вилоят» саҳифалари (бўш саҳифаларни бермаймиз).
    const cities = new Map<string, (string | null)[]>();
    for (const g of data.groups) {
      entries.push({ url: url(landingHref(g.category, g.city)), changeFrequency: "daily", priority: 0.6, lastModified: g.updatedAt ?? undefined });
      cities.set(g.city, [...(cities.get(g.city) ?? []), g.updatedAt]);
    }
    for (const [city, dates] of cities) {
      entries.push({ url: url(landingHref("", city)), changeFrequency: "daily", priority: 0.7, lastModified: latest(dates) });
    }
    for (const i of data.items) {
      entries.push({ url: url(`/items/${i.id}`), changeFrequency: "weekly", priority: 0.5, lastModified: i.updatedAt });
    }
  }
  entries.push({ url: url("/download"), changeFrequency: "monthly", priority: 0.5 });
  entries.push({ url: url("/privacy"), changeFrequency: "yearly", priority: 0.1 }, { url: url("/terms"), changeFrequency: "yearly", priority: 0.1 });
  // Ҳар бир саҳифанинг русча, лотинча, инглизча ва хитойча нусхалари: Google уларни ҳам топсин
  // (масалан, «обмен товаров» деб русча қидирганда русча саҳифа чиқсин).
  return entries.map((e) => ({ ...e, alternates: { languages: langAlternates(e.url.slice(SITE_URL.length) || "/") } }));
}
