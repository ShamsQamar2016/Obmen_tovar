import { regionLabel, type TKey } from "@obmen/shared";
import type { Metadata } from "next";
import { landingHref } from "@/lib/links";
import { ItemView } from "@/components/ItemView";
import type { ItemDetail } from "@/lib/api";
import { alternates, currentLang, DEFAULT_OG_IMAGES, jsonLd, langUrl, serverApi, snippet, t } from "@/lib/seo";

type Props = { params: Promise<{ id: string }> };

/** Эълон серверда олинади (кўришлар санамайди). Яширин/ўчирилган бўлса null: саҳифа браузерда ўзи юклайди. */
const getItem = (id: string) => (/^[\w-]{1,64}$/.test(id) ? serverApi<ItemDetail>(`/items/${id}`) : Promise.resolve(null));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const [item, lang] = await Promise.all([getItem(id), currentLang()]);
  if (!item) return { robots: { index: false } };
  const place = regionLabel(item.city, lang);
  const title = t(lang, "seo.itemTitle", { title: item.title, place });
  const description = snippet(
    [item.wants ? t(lang, "seo.itemWants", { wants: item.wants }) : "", item.description || t(lang, "seo.itemFallback", { place })].filter(Boolean).join(" "),
  );
  return {
    title,
    description,
    alternates: alternates(`/items/${id}`, lang),
    openGraph: {
      type: "article",
      title,
      description,
      url: `/items/${id}`,
      images: item.photos.length ? [{ url: item.photos[0], alt: item.title }] : DEFAULT_OG_IMAGES,
    },
  };
}

export default async function ItemPage({ params }: Props) {
  const { id } = await params;
  const [item, lang] = await Promise.all([getItem(id), currentLang()]);
  const ld = item && {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: t(lang, "nav.home"), item: langUrl("/", lang) },
          { "@type": "ListItem", position: 2, name: t(lang, `cat.${item.category}` as TKey), item: langUrl(landingHref(item.category, ""), lang) },
          { "@type": "ListItem", position: 3, name: regionLabel(item.city, lang), item: langUrl(landingHref(item.category, item.city), lang) },
          { "@type": "ListItem", position: 4, name: item.title },
        ],
      },
      {
        "@type": "ItemPage",
        url: langUrl(`/items/${id}`, lang),
        name: item.title,
        description: snippet(item.description || item.title, 300),
        datePublished: item.createdAt,
        dateModified: item.updatedAt,
        ...(item.photos[0] ? { primaryImageOfPage: { "@type": "ImageObject", url: item.photos[0] } } : {}),
        isPartOf: { "@type": "WebSite", name: "Obmen Tovar" },
      },
    ],
  };
  return (
    <>
      {ld && <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(ld)} />}
      <ItemView id={id} initial={item} />
    </>
  );
}
