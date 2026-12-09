import type { Metadata } from "next";
import { NewsView } from "@/components/NewsView";
import { alternates, currentLang, t } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const lang = await currentLang();
  return { title: t(lang, "news.title"), description: t(lang, "news.subtitle"), alternates: alternates("/news", lang) };
}

export default function NewsPage() {
  return <NewsView />;
}
