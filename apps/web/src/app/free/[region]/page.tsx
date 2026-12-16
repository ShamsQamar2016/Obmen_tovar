import { Landing, landingMetadata } from "@/components/Landing";

type Props = { params: Promise<{ region: string }> };

/** «Текинга» (даром) буюмлар битта вилоятда: /free/tashkent_city. */
export async function generateMetadata({ params }: Props) {
  return landingMetadata({ category: "", region: (await params).region, free: true });
}

export default async function FreeRegionPage({ params }: Props) {
  return <Landing category="" region={(await params).region} free />;
}
