import type { Metadata } from "next";
import { LegalPage } from "@/components/LegalPage";
import { PRIVACY } from "@/lib/legal";
import { currentLang } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  return { title: PRIVACY[await currentLang()].title };
}

export default function PrivacyPage() {
  return <LegalPage docs={PRIVACY} />;
}
