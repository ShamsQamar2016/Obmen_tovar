import { Landing, landingMetadata } from "@/components/Landing";
import type { SearchParams } from "@/lib/feed-server";

/** «Ижара» бўлими: бутун Ўзбекистон бўйича ижарага бериладиган эълонлар. */
export async function generateMetadata() {
  return landingMetadata({ category: "", kind: "rent" });
}

export default async function RentPage({ searchParams }: { searchParams: SearchParams }) {
  return <Landing search={searchParams} category="" kind="rent" />;
}
