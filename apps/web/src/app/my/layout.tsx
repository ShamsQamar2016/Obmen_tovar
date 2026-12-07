import type { Metadata } from "next";
import { currentLang, t } from "@/lib/seo";

/** Браузер вкладкасидаги ном (саҳифанинг ўзи браузерда юкланади). */
export async function generateMetadata(): Promise<Metadata> {
  return { title: t(await currentLang(), "nav.myItems"), robots: { index: false } };
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
