/** Android иловаси: пакет номи ва схемаси (apps/mobile/app.json). */
const APP_PACKAGE = "uz.obmentovar.app";
const APP_SCHEME = "obmentovar";

/** Сайт саҳифаси иловада ҳам бўлса — ўша саҳифа, бўлмаса илованинг бош экрани. */
export function appPath(sitePath: string): string {
  const path = sitePath.split(/[?#]/)[0];
  const m = path.match(/^\/(offers|items|users)\/([\w-]{1,40})(\/.*)?$/);
  if (m) return `/${m[1]}/${m[2]}`;
  if (["/offers", "/my", "/favorites", "/profile"].includes(path)) return path;
  return "/";
}

/** Фақат ўз сайтимиздаги нисбий йўл (очиқ redirect бўлмасин). */
export function safeSitePath(to: string | null | undefined): string {
  return to && to.startsWith("/") && !to.startsWith("//") && !to.includes("\\") ? to : "/";
}

/**
 * Android'нинг intent ҳаволаси: илова ўрнатилган бўлса ўша саҳифада очилади,
 * бўлмаса юклаб олиш саҳифасига ўтади.
 */
export function androidIntent(sitePath: string, origin: string): string {
  const fallback = encodeURIComponent(`${origin}/download`);
  return `intent:/${appPath(sitePath)}#Intent;scheme=${APP_SCHEME};package=${APP_PACKAGE};S.browser_fallback_url=${fallback};end`;
}
