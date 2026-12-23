import { Landing, landingMetadata } from "@/components/Landing";

/** «Ижара» бўлими: бутун Ўзбекистон бўйича ижарага бериладиган эълонлар. */
export async function generateMetadata() {
  return landingMetadata({ category: "", kind: "rent" });
}

export default async function RentPage() {
  return <Landing category="" kind="rent" />;
}
