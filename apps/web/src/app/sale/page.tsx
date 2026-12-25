import { Landing, landingMetadata } from "@/components/Landing";
import type { SearchParams } from "@/lib/feed-server";

/** «Сотув» бўлими: бутун Ўзбекистон бўйича сотиладиган эълонлар. */
export async function generateMetadata() {
  return landingMetadata({ category: "", kind: "sale" });
}

export default async function SalePage({ searchParams }: { searchParams: SearchParams }) {
  return <Landing search={searchParams} category="" kind="sale" />;
}
