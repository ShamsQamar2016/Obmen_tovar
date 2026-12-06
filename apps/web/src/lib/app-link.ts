import { appPath } from "@obmen/shared";

export { appPath, safeSitePath } from "@obmen/shared";

/** Android иловаси: пакет номи ва схемаси (apps/mobile/app.json). */
const APP_PACKAGE = "uz.obmentovar.app";
const APP_SCHEME = "obmentovar";

/**
 * Android'нинг intent ҳаволаси: илова ўрнатилган бўлса ўша саҳифада очилади,
 * бўлмаса юклаб олиш саҳифасига ўтади.
 */
export function androidIntent(sitePath: string, origin: string): string {
  const fallback = encodeURIComponent(`${origin}/download`);
  return `intent:/${appPath(sitePath)}#Intent;scheme=${APP_SCHEME};package=${APP_PACKAGE};S.browser_fallback_url=${fallback};end`;
}
