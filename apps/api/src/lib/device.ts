/** User-Agent'дан қисқа қурилма номи: «Android · Chrome», «iPhone · Safari», «Obmen Tovar иловаси (Android)». */
export function deviceOf(ua: string | undefined): string {
  if (!ua) return "?";
  // React Native (илова) Android'да okhttp, iOS'да CFNetwork/Darwin орқали сўрайди.
  if (/okhttp/i.test(ua)) return "Obmen Tovar app (Android)";
  if (/CFNetwork|Darwin/i.test(ua) && !/Mozilla/i.test(ua)) return "Obmen Tovar app (iOS)";
  const os = /Android/i.test(ua)
    ? "Android"
    : /iPhone|iPad|iPod/i.test(ua)
      ? "iPhone"
      : /Windows/i.test(ua)
        ? "Windows"
        : /Mac OS X|Macintosh/i.test(ua)
          ? "Mac"
          : /Linux/i.test(ua)
            ? "Linux"
            : "";
  const browser = /YaBrowser/i.test(ua)
    ? "Yandex"
    : /Edg\//i.test(ua)
      ? "Edge"
      : /OPR\/|Opera/i.test(ua)
        ? "Opera"
        : /Firefox\//i.test(ua)
          ? "Firefox"
          : /Chrome\//i.test(ua)
            ? "Chrome"
            : /Safari\//i.test(ua)
              ? "Safari"
              : "";
  const s = [os, browser].filter(Boolean).join(" · ");
  return s || ua.slice(0, 60);
}
