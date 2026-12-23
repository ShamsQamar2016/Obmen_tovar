import { Landing, landingMetadata } from "@/components/Landing";

/** «Сотув» бўлими: бутун Ўзбекистон бўйича сотиладиган эълонлар. */
export async function generateMetadata() {
  return landingMetadata({ category: "", kind: "sale" });
}

export default async function SalePage() {
  return <Landing category="" kind="sale" />;
}
