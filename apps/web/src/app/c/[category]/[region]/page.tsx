import { Landing, landingMetadata } from "@/components/Landing";

type Props = { params: Promise<{ category: string; region: string }> };

export async function generateMetadata({ params }: Props) {
  return landingMetadata(await params);
}

export default async function CategoryRegionPage({ params }: Props) {
  return <Landing {...await params} />;
}
