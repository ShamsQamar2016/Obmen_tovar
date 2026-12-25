import { Landing, landingMetadata } from "@/components/Landing";
import type { SearchParams } from "@/lib/feed-server";

/** «Текинга» (даром) буюмлар: бутун Ўзбекистон бўйича. */
export async function generateMetadata() {
  return landingMetadata({ category: "", free: true });
}

export default async function FreePage({ searchParams }: { searchParams: SearchParams }) {
  return <Landing search={searchParams} category="" free />;
}
