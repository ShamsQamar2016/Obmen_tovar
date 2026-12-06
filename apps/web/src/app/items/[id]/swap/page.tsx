import type { Metadata } from "next";
import { SwapView } from "@/components/SwapView";

export const metadata: Metadata = { title: "Swap — Obmen Tovar", robots: { index: false } };

export default async function SwapPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <SwapView id={id} />;
}
