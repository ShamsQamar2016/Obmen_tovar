import type { Metadata } from "next";
import { DeleteAccount } from "@/components/DeleteAccount";
import { currentLang, t } from "@/lib/seo";

// Google Play талаби: ҳисобни ўчириш иловасиз ҳам очиладиган саҳифада бўлиши керак.
export async function generateMetadata(): Promise<Metadata> {
  return { title: t(await currentLang(), "account.delete"), robots: { index: false } };
}

export default function DeleteAccountPage() {
  return <DeleteAccount />;
}
