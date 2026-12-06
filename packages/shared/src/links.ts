/** Сайт ва илова ҳаволалари: сайтдаги саҳифа иловада қайси экранга тўғри келади. */

/** Сайт саҳифаси иловада ҳам бўлса — ўша экран, бўлмаса илованинг бош экрани. */
export function appPath(sitePath: string): string {
  const path = sitePath.split(/[?#]/)[0].replace(/\/+$/, "") || "/";
  if (path === "/items/new") return "/new";
  const m = path.match(/^\/(offers|items|users)\/([\w-]{1,40})(\/.*)?$/);
  if (m) return `/${m[1]}/${m[2]}`;
  if (["/offers", "/my", "/favorites", "/profile", "/contact"].includes(path)) return path;
  return "/";
}

/** Фақат ўз сайтимиздаги нисбий йўл (очиқ redirect бўлмасин). */
export function safeSitePath(to: string | null | undefined): string {
  return to && to.startsWith("/") && !to.startsWith("//") && !to.includes("\\") ? to : "/";
}

/** Иловани очадиган сайт манзиллари (Android App Links). */
export const APP_LINK_HOSTS = ["almashaman.uz", "www.almashaman.uz"] as const;

/**
 * Иловага келган ҳавола (https://almashaman.uz/...) → илова ичидаги йўл.
 * /open?to=/offers/… — Telegram'даги «Иловада очиш» тугмаси.
 * Бошқа ҳаволалар (obmentovar://…) ўзгаришсиз қолади.
 */
export function incomingAppPath(url: string): string {
  const m = url.match(/^https?:\/\/([^/?#]+)([^#]*)/i);
  if (!m || !(APP_LINK_HOSTS as readonly string[]).includes(m[1].toLowerCase())) return url;
  const rest = m[2] || "/";
  const [path, query = ""] = rest.split("?");
  if (path.replace(/\/+$/, "") === "/open") {
    const to = new URLSearchParams(query).get("to");
    return appPath(safeSitePath(to));
  }
  return appPath(path || "/");
}
