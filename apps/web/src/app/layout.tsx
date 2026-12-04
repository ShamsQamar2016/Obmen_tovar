import { HTML_LANG, isLang, langFromAcceptLanguage, translate, type Lang } from "@obmen/shared";
import type { Metadata, Viewport } from "next";
import { cookies, headers } from "next/headers";
import { Footer, Header } from "@/components/Header";
import { AuthProvider } from "@/lib/auth";
import { I18nProvider } from "@/lib/i18n";
import { LANG_COOKIE } from "@/lib/lang-cookie";
import "./globals.css";

/** Тил: аввал cookie, бўлмаса браузер тили (Accept-Language), бўлмаса ўзбекча. */
async function currentLang(): Promise<Lang> {
  const fromCookie = (await cookies()).get(LANG_COOKIE)?.value;
  if (isLang(fromCookie)) return fromCookie;
  return langFromAcceptLanguage((await headers()).get("accept-language"));
}

export async function generateMetadata(): Promise<Metadata> {
  const lang = await currentLang();
  return {
    title: `Obmen Tovar — ${translate(lang, "app.tagline")}`,
    description: translate(lang, "meta.description"),
  };
}

export const viewport: Viewport = { themeColor: "#d92d20" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const lang = await currentLang();
  return (
    <html lang={HTML_LANG[lang]}>
      <body>
        <I18nProvider initialLang={lang}>
          <AuthProvider>
            <Header />
            <main className="mx-auto max-w-6xl px-4 py-6 sm:py-8">{children}</main>
            <Footer />
          </AuthProvider>
        </I18nProvider>
      </body>
    </html>
  );
}
