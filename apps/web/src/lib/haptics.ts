/**
 * Енгил титраш: Android браузерларида ишлайди, iPhone ва компьютерда жим ўтиб кетади.
 * Профилдан ўчирса бўлади. Суриш ва ёзишда ҳеч қачон ишламайди.
 */
const KEY = "obmen_haptics";

export function hapticsSupported() {
  return typeof navigator !== "undefined" && typeof navigator.vibrate === "function" && matchMedia("(pointer: coarse)").matches;
}
export function hapticsOn() {
  try {
    return localStorage.getItem(KEY) !== "off";
  } catch {
    return true;
  }
}
export function setHaptics(on: boolean) {
  try {
    if (on) localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, "off");
  } catch {}
  if (on) haptic.tap();
}
function buzz(pattern: number | number[]) {
  try {
    if (hapticsSupported() && hapticsOn()) navigator.vibrate(pattern);
  } catch {}
}
export const haptic = {
  /** Тугма, ҳавола, бўлим босилди. */
  tap: () => buzz(15),
  /** Иш бажарилди: икки енгил туртки. */
  success: () => buzz([15, 60, 20]),
  /** Хато: сал узунроқ икки туртки. */
  error: () => buzz([35, 50, 35]),
};
/** Сўров натижасини титраш билан билдиради. */
export function felt<T>(p: Promise<T>): Promise<T> {
  p.then(haptic.success, haptic.error);
  return p;
}
