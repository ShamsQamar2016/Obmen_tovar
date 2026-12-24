import type { Metadata, Viewport } from "next";
import { AgeGate } from "@/components/AgeGate";
import { Haptics } from "@/components/Haptics";
import { Footer, Header } from "@/components/Header";
import { AuthProvider } from "@/lib/auth";
import { FavoritesProvider } from "@/lib/favorites";
import { I18nProvider } from "@/lib/i18n";
import { currentLang, DEFAULT_OG_IMAGES, PREVIEW, SITE_URL, t } from "@/lib/seo";
import { HTML_LANG } from "@obmen/shared";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const lang = await currentLang();
  return {
    metadataBase: new URL(SITE_URL),
    // Ўзбек (кирилл) ва рус тилида номи кириллча: одамлар «обмен товар» деб қидиради.
    title: { default: t(lang, "seo.homeTitle"), template: `%s | ${t(lang, "seo.brand")}` },
    description: t(lang, "seo.homeDescription"),
    applicationName: "Almashaman",
    ...(PREVIEW ? { robots: { index: false, follow: false } } : {}),
    openGraph: { siteName: "Almashaman", type: "website", locale: HTML_LANG[lang].replace("-", "_"), images: DEFAULT_OG_IMAGES },
    twitter: { card: "summary_large_image" },
    // Қидирув тизимларида сайтни тасдиқлаш: Render → obmen-tovar-web → Environment'га берилган код қўйилади.
    verification: {
      google: process.env.GOOGLE_SITE_VERIFICATION || undefined,
      yandex: process.env.YANDEX_VERIFICATION || undefined,
      other: process.env.BING_VERIFICATION ? { "msvalidate.01": process.env.BING_VERIFICATION } : undefined,
    },
  };
}

// Телефон браузерларининг "тунги режими" сайт рангларини бузмаслиги учун: сайт фақат ёруғ.
// viewport-fit=cover: iPhone Safari (iOS 26) саҳифани соат остигача чизади; сарлавҳа ўша жойни ҳам
// ўз оқ фони билан қоплайди (env(safe-area-inset-*) ичкарига суради). Бошқа қурилмаларда ҳеч нарса ўзгармайди.
export const viewport: Viewport = { themeColor: "#5ba6d4", colorScheme: "only light", viewportFit: "cover" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const lang = await currentLang();
  return (
    <html lang={HTML_LANG[lang]}>
      <body>
        <I18nProvider initialLang={lang}>
          <AuthProvider>
            <FavoritesProvider>
              <Header />
              <main className="mx-auto max-w-6xl px-4 py-6 sm:py-8">{children}</main>
              <Footer />
              <AgeGate />
              <Haptics />
            </FavoritesProvider>
          </AuthProvider>
        </I18nProvider>
      </body>
    </html>
  );
}
