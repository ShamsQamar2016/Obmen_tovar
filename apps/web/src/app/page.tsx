import type { Item, Page } from "@obmen/shared";
import type { Metadata } from "next";
import { HomeView } from "@/components/HomeView";
import { alternates, currentLang, DEFAULT_OG_IMAGES, jsonLd, serverApi, SITE_URL, t } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const lang = await currentLang();
  const title = t(lang, "seo.homeTitle");
  const description = t(lang, "seo.homeDescription");
  return {
    title: { absolute: title },
    description,
    alternates: alternates("/", lang),
    openGraph: { title, description, url: "/", images: DEFAULT_OG_IMAGES },
  };
}

export default async function HomePage() {
  const lang = await currentLang();
  // Биринчи эълонлар серверда олинади: Google ва AI'лар уларни HTML'да тайёр кўради.
  const initial = await serverApi<Page<Item>>("/items?limit=24");
  const org = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${SITE_URL}/#org`,
        name: "Almashaman",
        alternateName: ["Алмашаман", "almashaman.uz", "Obmen Tovar", "Обмен Товар"],
        url: SITE_URL,
        logo: `${SITE_URL}/logo-v2.png`,
        description: t(lang, "seo.homeDescription"),
        areaServed: { "@type": "Country", name: "Uzbekistan" },
      },
      {
        "@type": "WebSite",
        "@id": `${SITE_URL}/#website`,
        name: "Almashaman",
        alternateName: ["Алмашаман", "almashaman.uz", "Obmen Tovar", "Обмен Товар"],
        url: SITE_URL,
        inLanguage: ["uz-Cyrl", "uz-Latn", "ru", "en", "zh-Hans"],
        publisher: { "@id": `${SITE_URL}/#org` },
      },
    ],
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(org)} />
      <HomeView initial={initial} />
    </>
  );
}
