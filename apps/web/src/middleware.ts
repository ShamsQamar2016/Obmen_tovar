import { NextResponse, type NextRequest } from "next/server";
import { LANG_COOKIE, LANG_HEADER } from "./lib/lang-cookie";

const LANGS = ["uz", "oz", "ru", "en", "zh"];

/**
 * ?lang=ru каби манзиллар: қидирув тизимлари ҳар бир тилни алоҳида саҳифа деб кўради.
 * Тил шу сўровда ишлатилади ва cookie'га ёзилади (кейинги саҳифалар ҳам шу тилда очилади).
 */
export function middleware(req: NextRequest) {
  const lang = req.nextUrl.searchParams.get("lang");
  if (!lang || !LANGS.includes(lang)) return NextResponse.next();
  const h = new Headers(req.headers);
  h.set(LANG_HEADER, lang);
  const res = NextResponse.next({ request: { headers: h } });
  res.cookies.set(LANG_COOKIE, lang, { path: "/", maxAge: 31536000, sameSite: "lax" });
  return res;
}

export const config = { matcher: ["/((?!_next/|api/|.*\\.(?:png|ico|svg|jpg|webp|txt|xml)$).*)"] };
