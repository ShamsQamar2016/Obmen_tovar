import { itemPageFallback, itemPageTitle, placeLabel, regionLabel, type TKey } from "@obmen/shared";
import type { Metadata } from "next";
import { landingHref } from "@/lib/links";
import { ItemView } from "@/components/ItemView";
import type { ItemDetail } from "@/lib/api";
import { alternates, currentLang, DEFAULT_OG_IMAGES, jsonLd, langUrl, serverApi, snippet, t } from "@/lib/seo";

type Props = { params: Promise<{ id: string }> };

/** Эълон серверда олинади (кўришлар санамайди). Яширин/ўчирилган бўлса null: саҳифа браузерда ўзи юклайди. */
const getItem = async (id: string) => {
  if (!/^[\w-]{1,64}$/.test(id)) return null;
  const lang = await currentLang();
  return serverApi<ItemDetail>(`/items/${id}`, 60, lang);
};
/** Қидирув тизимлари ва ҳавола кўриниши учун: саҳифа тилидаги таржима (бўлса). */
const textOf = (item: ItemDetail) => ({ title: item.tr?.title ?? item.title, description: item.tr?.description ?? item.description });

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const [item, lang] = await Promise.all([getItem(id), currentLang()]);
  if (!item) return { title: t(lang, "notFound.itemTitle"), robots: { index: false } };
  const place = placeLabel(item.city, item.district, lang);
  const text = textOf(item);
  const kind = item.free ? "free" : item.kind || "swap";
  const title = itemPageTitle(kind, lang, { title: text.title, place });
  const description = snippet(text.description || itemPageFallback(kind, lang, place));
  return {
    title,
    description,
    alternates: alternates(`/items/${id}`, lang),
    openGraph: {
      type: "article",
      title,
      description,
      url: `/items/${id}`,
      images: item.photos.length ? [{ url: item.photos[0], alt: text.title }] : DEFAULT_OG_IMAGES,
    },
  };
}

export default async function ItemPage({ params }: Props) {
  const { id } = await params;
  const [item, lang] = await Promise.all([getItem(id), currentLang()]);
  const text = item && textOf(item);
  const ld = item && text && {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: t(lang, "nav.home"), item: langUrl("/", lang) },
          { "@type": "ListItem", position: 2, name: t(lang, `cat.${item.category}` as TKey), item: langUrl(landingHref(item.category, ""), lang) },
          { "@type": "ListItem", position: 3, name: regionLabel(item.city, lang), item: langUrl(landingHref(item.category, item.city), lang) },
          { "@type": "ListItem", position: 4, name: text.title },
        ],
      },
      {
        "@type": "ItemPage",
        url: langUrl(`/items/${id}`, lang),
        name: text.title,
        description: snippet(text.description || text.title, 300),
        datePublished: item.createdAt,
        dateModified: item.updatedAt,
        ...(item.photos[0] ? { primaryImageOfPage: { "@type": "ImageObject", url: item.photos[0] } } : {}),
        isPartOf: { "@type": "WebSite", name: "Almashaman" },
      },
      // Сотиладиган буюм: Google нархини қидирув натижасида кўрсатиши учун Product + Offer.
      ...(item.kind === "sale" && item.price != null
        ? [
            {
              "@type": "Product",
              name: text.title,
              description: snippet(text.description || text.title, 300),
              ...(item.photos[0] ? { image: item.photos.slice(0, 3) } : {}),
              offers: {
                "@type": "Offer",
                url: langUrl(`/items/${id}`, lang),
                price: item.price,
                priceCurrency: item.currency ?? "UZS",
                availability: item.status === "ACTIVE" ? "https://schema.org/InStock" : "https://schema.org/SoldOut",
                itemCondition: item.condition === "new" ? "https://schema.org/NewCondition" : item.condition === "used" ? "https://schema.org/UsedCondition" : undefined,
              },
            },
          ]
        : []),
    ],
  };
  return (
    <>
      {ld && <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(ld)} />}
      <ItemView id={id} initial={item} />
    </>
  );
}
