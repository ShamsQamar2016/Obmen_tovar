import { CATEGORIES, CATEGORY_IDS, REGIONS, regionLabel, type CategoryId, type Lang, type TKey } from "@obmen/shared";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Art } from "@/components/Art";
import { Feed, FeedLink } from "@/components/Feed";
import { plain } from "@/lib/art";
import { CUTS } from "@/lib/cuts";
import { initialFeed, type SearchParams } from "@/lib/feed-server";
import { freeHref, kindHref, landingHref } from "@/lib/links";
import { alternates, currentLang, DEFAULT_OG_IMAGES, jsonLd, langUrl, t } from "@/lib/seo";

/** Тоифа/вилоят саҳифалари: /c/electronics, /c/electronics/samarkand, /c/all/samarkand; текин буюмлар: /free, /free/samarkand. */
export interface LandingParams {
  category: string;
  region?: string;
  /** «Текинга» (даром) буюмлар саҳифаси. */
  free?: boolean;
  /** «Сотув» ёки «Ижара» саҳифаси (/sale, /rent). */
  kind?: "sale" | "rent";
}

function validate({ category, region, free, kind }: LandingParams): { category: CategoryId | ""; city: string } {
  const isCat = (CATEGORY_IDS as readonly string[]).includes(category);
  if (!free && !kind && !isCat && !(category === "all" && region)) notFound();
  if (region && !(REGIONS as readonly string[]).includes(region)) notFound();
  return { category: isCat ? (category as CategoryId) : "", city: region ?? "" };
}

const catName = (id: string, lang: Lang) => t(lang, `cat.${id}` as TKey);

/** «бутун Ўзбекистон бўйича...» → «Бутун Ўзбекистон бўйича...». */
const sentence = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function texts(category: string, city: string, lang: Lang, free = false, kind?: "sale" | "rent") {
  const place = city ? regionLabel(city, lang) : t(lang, "seo.allUzbekistan");
  if (kind === "sale") return { title: t(lang, "seo.saleTitle", { place }), description: sentence(t(lang, "seo.saleDescription", { place })) };
  if (kind === "rent") return { title: t(lang, "seo.rentTitle", { place }), description: sentence(t(lang, "seo.rentDescription", { place })) };
  if (free) {
    return { title: t(lang, "seo.freeTitle", { place }), description: sentence(t(lang, "seo.freeDescription", { place })) };
  }
  if (!category) {
    return { title: t(lang, "seo.regionTitle", { place }), description: sentence(t(lang, "seo.regionDescription", { place })) };
  }
  const name = catName(category, lang);
  return { title: t(lang, "seo.catTitle", { category: name, place }), description: t(lang, "seo.catDescription", { category: name, place }) };
}

export async function landingMetadata(params: LandingParams): Promise<Metadata> {
  const { category, city } = validate(params);
  const lang = await currentLang();
  const { title, description } = texts(category, city, lang, params.free, params.kind);
  const path = params.kind ? kindHref(params.kind) : params.free ? freeHref(city) : landingHref(category, city);
  return { title, description, alternates: alternates(path, lang), openGraph: { title, description, url: path, images: DEFAULT_OG_IMAGES } };
}

export async function Landing({ search, ...params }: LandingParams & { search: SearchParams }) {
  const { category, city } = validate(params);
  const lang = await currentLang();
  const free = !!params.free;
  const kind = params.kind;
  const { title, description } = texts(category, city, lang, free, kind);
  const base = { category, city, kind: kind ?? (free ? ("free" as const) : ("" as const)) };
  const initial = await initialFeed(search, lang, base);

  const crumbs = [
    { name: t(lang, "nav.home"), path: "/" },
    ...(free ? [{ name: t(lang, "free.tile"), path: freeHref("") }] : []),
    ...(kind ? [{ name: plain(t(lang, kind === "rent" ? "tab.rent" : "tab.sale")), path: kindHref(kind) }] : []),
    ...(category ? [{ name: catName(category, lang), path: landingHref(category, "") }] : []),
    ...(city ? [{ name: regionLabel(city, lang), path: free ? freeHref(city) : landingHref(category, city) }] : []),
  ];
  const breadcrumbLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: crumbs.map((c, i) => ({ "@type": "ListItem", position: i + 1, name: c.name, item: langUrl(c.path, lang) })),
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(breadcrumbLd)} />
      {/* Кундузги осмон ва шу бўлимнинг буюми. */}
      <header className="bleed daylight -mt-6 overflow-hidden sm:-mt-8">
        <div className="mx-auto max-w-6xl px-4 pb-14 pt-4 sm:pb-20 sm:pt-6">
          <nav aria-label="breadcrumb" className="mb-3 flex flex-wrap items-center gap-1.5 text-sm">
            {crumbs.map((c, i) => (
              <span key={c.path} className="flex items-center gap-1.5">
                {i > 0 && <span aria-hidden>›</span>}
                {i < crumbs.length - 1 ? (
                  <Link href={c.path} className="underline decoration-ink/35 underline-offset-2 hover:decoration-ink">{c.name}</Link>
                ) : (
                  <span className="font-semibold">{c.name}</span>
                )}
              </span>
            ))}
          </nav>
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3">
            <div className="min-w-0">
              <h1 className="display text-balance text-[1.75rem] sm:text-5xl">{title}</h1>
              <p className="mt-3 hidden max-w-2xl leading-relaxed text-ink/85 sm:block">{description}</p>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={CUTS[kind ?? (free ? "free" : category || "all")]} alt="" width={420} height={420} className="-mr-3 w-[136px] sm:w-[280px]" />
            <p className="col-span-2 mt-3 text-[15px] leading-relaxed text-ink/85 sm:hidden">{description}</p>
          </div>
        </div>
      </header>

      <div className="relative z-10 -mt-8">
        <Feed key={`${base.kind || category}/${city}`} initial={initial} base={base} landing />
      </div>

      {/* Ички ҳаволалар: одамлар учун қулай, қидирув тизимлари эса бошқа саҳифаларни шу орқали топади. */}
      <section className="mt-12 grid gap-8 md:grid-cols-2">
        <div>
          <h2 className="display mb-4 text-2xl">{t(lang, "seo.otherRegions")}</h2>
          <ul className="flex flex-wrap gap-2">
            {REGIONS.map((r) => (
              <li key={r}>
                <FeedLink
                  category={category}
                  city={r}
                  kind={base.kind}
                  className={`inline-block rounded-full px-3 py-1.5 text-sm ${r === city ? "bg-ink font-semibold text-white" : "bg-white hover:bg-pad"}`}
                >
                  {regionLabel(r, lang)}
                </FeedLink>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h2 className="display mb-4 text-2xl">{t(lang, "seo.otherCategories")}</h2>
          <ul className="flex flex-wrap gap-2">
            {CATEGORIES.filter((c) => c.id !== category).map((c) => (
              <li key={c.id}>
                <FeedLink category={c.id} city={city} kind={base.kind} className="inline-flex items-center gap-1.5 rounded-full bg-white py-1 pl-1 pr-3.5 text-sm hover:bg-pad">
                  <Art id={c.id} className="h-8 w-8 rounded-full" /> {catName(c.id, lang)}
                </FeedLink>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </>
  );
}
