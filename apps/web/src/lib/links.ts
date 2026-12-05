/** Тоифа/вилоят саҳифасининг манзили: /c/electronics, /c/electronics/samarkand, /c/all/samarkand. */
export function landingHref(category: string, city: string): string {
  if (!category && !city) return "/";
  return city ? `/c/${category || "all"}/${city}` : `/c/${category}`;
}
