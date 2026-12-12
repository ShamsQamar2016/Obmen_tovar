import type { Metadata } from "next";
import { currentLang, t } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  return { title: t(await currentLang(), "alerts.title"), robots: { index: false } };
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
