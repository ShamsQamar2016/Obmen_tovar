import type { Metadata } from "next";
import { SwapView } from "@/components/SwapView";
import { currentLang, t } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  return { title: t(await currentLang(), "owner.swap"), robots: { index: false } };
}

export default async function SwapPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <SwapView id={id} />;
}
