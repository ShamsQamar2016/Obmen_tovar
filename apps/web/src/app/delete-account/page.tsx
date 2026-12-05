import type { Metadata } from "next";
import { DeleteAccount } from "@/components/DeleteAccount";

// Google Play талаби: ҳисобни ўчириш иловасиз ҳам очиладиган саҳифада бўлиши керак.
export const metadata: Metadata = { title: "Delete account — Obmen Tovar", robots: { index: false } };

export default function DeleteAccountPage() {
  return <DeleteAccount />;
}
