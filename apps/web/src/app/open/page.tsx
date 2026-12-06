import type { Metadata } from "next";
import { Suspense } from "react";
import { OpenInApp } from "@/components/OpenInApp";

export const metadata: Metadata = { title: "Obmen Tovar", robots: { index: false } };

/** Telegram'даги «📱 Иловада очиш» тугмаси: /open?to=/offers/… */
export default function OpenPage() {
  return (
    <Suspense>
      <OpenInApp />
    </Suspense>
  );
}
