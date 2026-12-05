import { CATEGORIES, REGIONS, regionLabel, translate, type TKey } from "@obmen/shared";
import { landingHref } from "@/lib/links";
import { SITE_URL } from "@/lib/seo";

/** Ҳар сафар сўралганда тайёрланади: сайт манзили (SITE_URL) ва эълонлар доим янги бўлсин. API жавоби 1 соат кешланади. */
export const dynamic = "force-dynamic";


/** llms.txt — AI ассистентлари учун сайт ҳақида қисқа маълумот (https://llmstxt.org). */
export function GET() {
  const cat = (id: string, l: "uz" | "ru" | "en") => translate(l, `cat.${id}` as TKey);
  const body = `# Obmen Tovar

> Obmen Tovar (${SITE_URL}) — free barter platform in Uzbekistan: people swap things they don't need for things they want, without money. Обмен вещей в Узбекистане без денег. Ўзбекистонда буюмни буюмга пулсиз алмаштириш платформаси.

- Posting a listing is free. Users publish an item (photos, description, region, what they want in return) and send each other swap offers; after both sides agree they chat and meet in person.
- Languages: Uzbek (Cyrillic and Latin), Russian, English, Chinese. Add ?lang=ru, ?lang=en, ?lang=oz or ?lang=zh to any page URL.
- Mobile app (Android) and Telegram bot are also available.
- Covers all regions of Uzbekistan: ${REGIONS.map((r) => regionLabel(r, "en")).join(", ")}.

## Main pages

- [Latest listings](${SITE_URL}/): newest swap listings, search, categories
- [Sitemap](${SITE_URL}/sitemap.xml): every active listing and category page

## Categories

${CATEGORIES.map((c) => `- [${cat(c.id, "en")} / ${cat(c.id, "ru")} / ${cat(c.id, "uz")}](${SITE_URL}${landingHref(c.id, "")})`).join("\n")}

## Listings by region

${REGIONS.map((r) => `- [${regionLabel(r, "en")} / ${regionLabel(r, "ru")}](${SITE_URL}${landingHref("", r)})`).join("\n")}

## Optional

- [Privacy policy](${SITE_URL}/privacy)
- [Terms of use](${SITE_URL}/terms)
`;
  return new Response(body, { headers: { "content-type": "text/plain; charset=utf-8" } });
}
