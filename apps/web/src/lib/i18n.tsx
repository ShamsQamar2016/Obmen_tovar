"use client";

import { HTML_LANG, translate, type Lang, type T } from "@obmen/shared";
import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useMemo, useState } from "react";
import { setApiLang } from "./api";
import { calm } from "./calm";
import { LANG_COOKIE } from "./lang-cookie";

interface I18n {
  lang: Lang;
  t: T;
  setLang: (l: Lang) => void;
}

const I18nContext = createContext<I18n | null>(null);

export function I18nProvider({ initialLang, children }: { initialLang: Lang; children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>(initialLang);
  setApiLang(lang);
  const router = useRouter();

  const setLang = useCallback((l: Lang) => {
    document.cookie = `${LANG_COOKIE}=${l}; path=/; max-age=31536000; samesite=lax`;
    document.documentElement.lang = HTML_LANG[l];
    // Манзилдаги ?lang= эскирди: олиб ташлаймиз (янгиланганда ҳам танланган тил қолсин).
    const url = new URL(window.location.href);
    if (url.searchParams.has("lang")) {
      url.searchParams.delete("lang");
      // null — Next.js ҳам янги манзилни билсин, акс ҳолда қуйидаги refresh эски ?lang= билан кетади.
      window.history.replaceState(null, "", url.pathname + url.search + url.hash);
    }
    setApiLang(l);
    setLangState(l);
    // Серверда ёзилган матнлар (тоифа саҳифаси сарлавҳаси, ҳаволалар) ҳам янги тилда келсин.
    router.refresh();
  }, [router]);

  const value = useMemo(() => ({ lang, t: ((key, vars) => calm(translate(lang, key, vars))) as T, setLang }), [lang, setLang]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n must be used inside I18nProvider");
  return ctx;
}
