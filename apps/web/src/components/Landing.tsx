import { CATEGORIES, CATEGORY_IDS, REGIONS, regionLabel, type CategoryId, type Item, type Lang, type Page, type TKey } from "@obmen/shared";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Art } from "@/components/Art";
import { Feed } from "@/components/Feed";
import { plain } from "@/lib/art";
import { freeHref, kindHref, landingHref } from "@/lib/links";
import { alternates, currentLang, DEFAULT_OG_IMAGES, jsonLd, langUrl, serverApi, t } from "@/lib/seo";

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

function texts(category: string, city: string, lang: Lang, free = false, kind?: "sale" | "rent") {
  const place = city ? regionLabel(city, lang) : t(lang, "seo.allUzbekistan");
  if (kind === "sale") return { title: t(lang, "seo.saleTitle", { place }), description: t(lang, "seo.saleDescription", { place }) };
  if (kind === "rent") return { title: t(lang, "seo.rentTitle", { place }), description: t(lang, "seo.rentDescription", { place }) };
  if (free) {
    return { title: t(lang, "seo.freeTitle", { place }), description: t(lang, "seo.freeDescription", { place }) };
  }
  if (!category) {
    return { title: t(lang, "seo.regionTitle", { place }), description: t(lang, "seo.regionDescription", { place }) };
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

export async function Landing(params: LandingParams) {
  const { category, city } = validate(params);
  const lang = await currentLang();
  const free = !!params.free;
  const kind = params.kind;
  const { title, description } = texts(category, city, lang, free, kind);
  const qs = new URLSearchParams({
    limit: "24",
    ...(category ? { category } : {}),
    ...(city ? { city } : {}),
    ...(free ? { free: "1" } : {}),
    ...(kind ? { kind } : {}),
  });
  const initial = await serverApi<Page<Item>>(`/items?${qs}`);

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
      {/* Бош саҳифадаги студиянинг кичиги: супада шу бўлимнинг буюми. */}
      <header className="bleed stage -mt-6 overflow-hidden text-white sm:-mt-8">
        <div className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 px-4 pb-12 pt-4 sm:pb-16 sm:pt-6">
          <nav aria-label="breadcrumb" className="col-span-2 mb-3 flex flex-wrap items-center gap-1.5 text-sm text-white">
            {crumbs.map((c, i) => (
              <span key={c.path} className="flex items-center gap-1.5">
                {i > 0 && <span aria-hidden>›</span>}
                {i < crumbs.length - 1 ? (
                  <Link href={c.path} className="underline decoration-white/40 underline-offset-2 hover:decoration-white">{c.name}</Link>
                ) : (
                  <span className="font-semibold">{c.name}</span>
                )}
              </span>
            ))}
          </nav>
          <div className="min-w-0">
            <h1 className="display text-balance text-[2.2rem] sm:text-6xl">{title}</h1>
            <p className="mt-2.5 hidden max-w-2xl leading-relaxed text-white sm:block">{description}</p>
          </div>
          <span className="podium podium-sun flex w-[104px] justify-center self-end pb-2.5 sm:w-[210px] sm:pb-5">
            <Art id={kind ?? (free ? "free" : category || "swap")} eager className="h-[92px] w-[92px] sm:h-[180px] sm:w-[180px]" />
          </span>
          <p className="col-span-2 mt-4 text-[15px] leading-relaxed text-white sm:hidden">{description}</p>
        </div>
      </header>

      <div className="relative z-10 -mt-8">
        <Feed key={`${kind ?? (free ? "free" : category)}/${city}`} initial={initial} category={category} city={city} free={free} kind={kind ?? ""} landing />
      </div>

      {/* Ички ҳаволалар: одамлар учун қулай, қидирув тизимлари эса бошқа саҳифаларни шу орқали топади. */}
      <section className="mt-12 grid gap-8 md:grid-cols-2">
        <div>
          <h2 className="display mb-4 text-3xl">{t(lang, "seo.otherRegions")}</h2>
          <ul className="flex flex-wrap gap-2">
            {REGIONS.map((r) => (
              <li key={r}>
                <Link
                  href={free ? freeHref(r) : landingHref(category, r)}
                  className={`inline-block rounded-full px-3 py-1.5 text-sm ring-1 ${r === city ? "bg-ink font-semibold text-white ring-ink" : "bg-white ring-[#d5e0cc] hover:ring-brand"}`}
                >
                  {regionLabel(r, lang)}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h2 className="display mb-4 text-3xl">{t(lang, "seo.otherCategories")}</h2>
          <ul className="flex flex-wrap gap-2">
            {CATEGORIES.filter((c) => c.id !== category).map((c) => (
              <li key={c.id}>
                <Link href={landingHref(c.id, city)} className="inline-flex items-center gap-1.5 rounded-full bg-white py-1 pl-1.5 pr-3 text-sm ring-1 ring-[#d5e0cc] hover:ring-brand">
                  <Art id={c.id} className="h-7 w-7" /> {catName(c.id, lang)}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </>
  );
}
