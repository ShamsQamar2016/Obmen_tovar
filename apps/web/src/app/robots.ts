import type { MetadataRoute } from "next";
import { PREVIEW, SITE_URL } from "@/lib/seo";

/** Ҳар сафар сўралганда тайёрланади: сайт манзили (SITE_URL) ва эълонлар доим янги бўлсин. API жавоби 1 соат кешланади. */
export const dynamic = "force-dynamic";

/** Шахсий саҳифалар (профил, таклифлар, админ...) ёпиқ; эълонлар ва тоифалар — ҳамма учун, AI ботлари ҳам. */
const PRIVATE = ["/admin", "/my", "/profile", "/offers", "/favorites", "/searches", "/auth/", "/login", "/reset-password", "/verify-email", "/items/new", "/items/*/edit", "/users/*/chain", "/open"];

export default function robots(): MetadataRoute.Robots {
  // Синов нусхаси қидирув тизимларига ёпиқ.
  if (PREVIEW) return { rules: { userAgent: "*", disallow: "/" } };
  return {
    rules: [
      { userAgent: "*", allow: "/", disallow: PRIVATE },
      // AI қидирув ва ассистентлари: очиқ рухсат (уларда ҳам сайтимиз кўрсатилсин).
      {
        userAgent: ["GPTBot", "OAI-SearchBot", "ChatGPT-User", "ClaudeBot", "Claude-SearchBot", "Claude-User", "PerplexityBot", "Google-Extended", "Applebot-Extended", "YandexBot", "Bingbot"],
        allow: "/",
        disallow: PRIVATE,
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
