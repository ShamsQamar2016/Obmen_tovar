import type { Metadata, Viewport } from "next";
import { Header } from "@/components/Header";
import { AuthProvider } from "@/lib/auth";
import "./globals.css";

export const metadata: Metadata = {
  title: "Obmen Tovar — буюмни буюмга алмашинг",
  description: "Пулсиз алмашув платформаси. Скрепкадан уйгача — ўз алмашув занжирингизни бошланг.",
};

export const viewport: Viewport = { themeColor: "#d92d20" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="uz-Cyrl">
      <body>
        <AuthProvider>
          <Header />
          <main className="mx-auto max-w-6xl px-4 py-6 sm:py-8">{children}</main>
          <footer className="mx-auto max-w-6xl px-4 pb-10 pt-6 text-center text-sm text-stone-400">
            📎 Obmen Tovar — буюмни буюмга алмашинг
          </footer>
        </AuthProvider>
      </body>
    </html>
  );
}
