import { Landing, landingMetadata } from "@/components/Landing";

type Props = { params: Promise<{ category: string }> };

export async function generateMetadata({ params }: Props) {
  return landingMetadata(await params);
}

export default async function CategoryPage({ params }: Props) {
  return <Landing {...await params} />;
}
