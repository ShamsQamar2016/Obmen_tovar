import type { Metadata } from "next";
import { LegalPage } from "@/components/LegalPage";
import { TERMS } from "@/lib/legal";
import { currentLang } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  return { title: TERMS[await currentLang()].title };
}

export default function TermsPage() {
  return <LegalPage docs={TERMS} />;
}
