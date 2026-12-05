import { DEFAULT_LANG, HTML_LANG, isLang, translate, type Lang } from "@obmen/shared";
import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import { Footer, Header } from "@/components/Header";
import { AuthProvider } from "@/lib/auth";
import { FavoritesProvider } from "@/lib/favorites";
import { I18nProvider } from "@/lib/i18n";
import { LANG_COOKIE } from "@/lib/lang-cookie";
import "./globals.css";

/** Тил: фойдаланувчи танлаган бўлса (cookie) — ўша, бўлмаса ҳар доим ўзбекча (кирилл). */
async function currentLang(): Promise<Lang> {
  const fromCookie = (await cookies()).get(LANG_COOKIE)?.value;
  if (isLang(fromCookie)) return fromCookie;
  return DEFAULT_LANG;
}

export async function generateMetadata(): Promise<Metadata> {
  const lang = await currentLang();
  return {
    title: `Obmen Tovar — ${translate(lang, "app.tagline")}`,
    description: translate(lang, "meta.description"),
  };
}

// Телефон браузерларининг "тунги режими" сайт рангларини бузмаслиги учун: сайт фақат ёруғ.
export const viewport: Viewport = { themeColor: "#0d9511", colorScheme: "only light" };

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
            </FavoritesProvider>
          </AuthProvider>
        </I18nProvider>
      </body>
    </html>
  );
}
