import { Landing, landingMetadata } from "@/components/Landing";
import type { SearchParams } from "@/lib/feed-server";

type Props = { params: Promise<{ category: string }>; searchParams: SearchParams };

export async function generateMetadata({ params }: Props) {
  return landingMetadata(await params);
}

export default async function CategoryPage({ params, searchParams }: Props) {
  return <Landing search={searchParams} {...await params} />;
}
