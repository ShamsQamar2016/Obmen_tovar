/** Тоифа/вилоят саҳифасининг манзили: /c/electronics, /c/electronics/samarkand, /c/all/samarkand. */
export function landingHref(category: string, city: string): string {
  if (!category && !city) return "/";
  return city ? `/c/${category || "all"}/${city}` : `/c/${category}`;
}

/** Android иловасининг охирги версияси: APK GitHub Releases'да, ҳавола ҳар доим энг янгисига олиб боради. */
export const APP_RELEASE = {
  version: "0.6.1",
  apkUrl: "https://github.com/ShamsQamar2016/Obmen_tovar/releases/latest/download/obmen-tovar.apk",
};
