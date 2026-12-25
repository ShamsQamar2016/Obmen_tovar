import { Landing, landingMetadata } from "@/components/Landing";
import type { SearchParams } from "@/lib/feed-server";

type Props = { params: Promise<{ region: string }>; searchParams: SearchParams };

/** «Текинга» (даром) буюмлар битта вилоятда: /free/tashkent_city. */
export async function generateMetadata({ params }: Props) {
  return landingMetadata({ category: "", region: (await params).region, free: true });
}

export default async function FreeRegionPage({ params, searchParams }: Props) {
  return <Landing search={searchParams} category="" region={(await params).region} free />;
}
