/** Тоифа/вилоят саҳифасининг манзили: /c/electronics, /c/electronics/samarkand, /c/all/samarkand. */
export function landingHref(category: string, city: string): string {
  if (!category && !city) return "/";
  return city ? `/c/${category || "all"}/${city}` : `/c/${category}`;
}

/** «Текинга» (даром) буюмлар саҳифаси: /free, /free/tashkent_city. Google «отдам даром» деб қидирганда шу саҳифа чиқади. */
export function freeHref(city: string): string {
  return city ? `/free/${city}` : "/free";
}

/** Сотув ва ижара бўлимлари: /sale, /rent. */
export function kindHref(kind: "sale" | "rent"): string {
  return `/${kind}`;
}

/** Android иловасининг охирги версияси: APK GitHub Releases'да, ҳавола ҳар доим энг янгисига олиб боради. */
export const APP_RELEASE = {
  version: "0.6.1",
  apkUrl: "https://github.com/ShamsQamar2016/Obmen_tovar/releases/latest/download/obmen-tovar.apk",
};
