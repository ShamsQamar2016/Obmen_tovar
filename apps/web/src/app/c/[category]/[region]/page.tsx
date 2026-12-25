import { Landing, landingMetadata } from "@/components/Landing";
import type { SearchParams } from "@/lib/feed-server";

type Props = { params: Promise<{ category: string; region: string }>; searchParams: SearchParams };

export async function generateMetadata({ params }: Props) {
  return landingMetadata(await params);
}

export default async function CategoryRegionPage({ params, searchParams }: Props) {
  return <Landing search={searchParams} {...await params} />;
}
