import { CATEGORIES, CATEGORY_IDS, REGIONS, regionLabel, type CategoryId, type Item, type Lang, type Page, type TKey } from "@obmen/shared";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Feed } from "@/components/Feed";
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
    ...(kind ? [{ name: t(lang, kind === "rent" ? "tab.rent" : "tab.sale"), path: kindHref(kind) }] : []),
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
      <nav aria-label="breadcrumb" className="mb-3 flex flex-wrap items-center gap-1.5 text-sm text-stone-500">
        {crumbs.map((c, i) => (
          <span key={c.path} className="flex items-center gap-1.5">
            {i > 0 && <span aria-hidden>›</span>}
            {i < crumbs.length - 1 ? (
              <Link href={c.path} className="hover:text-stone-800 hover:underline">{c.name}</Link>
            ) : (
              <span className="font-medium text-stone-700">{c.name}</span>
            )}
          </span>
        ))}
      </nav>
      <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{title}</h1>
      <p className="mb-6 mt-2 max-w-3xl text-stone-600">{description}</p>

      <Feed key={`${kind ?? (free ? "free" : category)}/${city}`} initial={initial} category={category} city={city} free={free} kind={kind ?? ""} landing />

      {/* Ички ҳаволалар: одамлар учун қулай, қидирув тизимлари эса бошқа саҳифаларни шу орқали топади. */}
      <section className="mt-12 grid gap-8 md:grid-cols-2">
        <div>
          <h2 className="mb-3 text-lg font-semibold">{t(lang, "seo.otherRegions")}</h2>
          <ul className="flex flex-wrap gap-2">
            {REGIONS.map((r) => (
              <li key={r}>
                <Link
                  href={free ? freeHref(r) : landingHref(category, r)}
                  className={`inline-block rounded-full px-3 py-1.5 text-sm ring-1 ${r === city ? "bg-emerald-50 font-semibold text-brand ring-brand" : "bg-white ring-stone-200 hover:ring-stone-300"}`}
                >
                  {regionLabel(r, lang)}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h2 className="mb-3 text-lg font-semibold">{t(lang, "seo.otherCategories")}</h2>
          <ul className="flex flex-wrap gap-2">
            {CATEGORIES.filter((c) => c.id !== category).map((c) => (
              <li key={c.id}>
                <Link href={landingHref(c.id, city)} className="inline-block rounded-full bg-white px-3 py-1.5 text-sm ring-1 ring-stone-200 hover:ring-stone-300">
                  {c.icon} {catName(c.id, lang)}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </>
  );
}
