import { Landing, landingMetadata } from "@/components/Landing";

/** «Текинга» (даром) буюмлар: бутун Ўзбекистон бўйича. */
export async function generateMetadata() {
  return landingMetadata({ category: "", free: true });
}

export default async function FreePage() {
  return <Landing category="" free />;
}
