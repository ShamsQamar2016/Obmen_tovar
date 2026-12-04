import { DEFAULT_LANG, isLang, makeT, normalizeLang, type Lang, type T } from "@obmen/shared";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { kv, setApiLang } from "./api";

const LANG_KEY = "obmen_lang";

/** Телефон тилини аниқлайди (ru-RU → ru). Бизда йўқ тил бўлса — ўзбекча. */
function deviceLang(): Lang {
  try {
    return normalizeLang(Intl.DateTimeFormat().resolvedOptions().locale) ?? DEFAULT_LANG;
  } catch {
    return DEFAULT_LANG;
  }
}

interface I18n {
  lang: Lang;
  t: T;
  setLang: (l: Lang) => void;
}

const I18nContext = createContext<I18n | null>(null);

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>(deviceLang);
  const [ready, setReady] = useState(false);
  setApiLang(lang);

  // Аввал танланган тилни хотирадан оламиз.
  useEffect(() => {
    kv.get(LANG_KEY)
      .then((v) => isLang(v) && setLangState(v))
      .catch(() => {})
      .finally(() => setReady(true));
  }, []);

  const setLang = useCallback((l: Lang) => {
    setApiLang(l);
    setLangState(l);
    void kv.set(LANG_KEY, l).catch(() => {});
  }, []);

  const value = useMemo(() => ({ lang, t: makeT(lang), setLang }), [lang, setLang]);
  // Тил аниқ бўлмагунча ҳеч нарса кўрсатмаймиз (бир лаҳзалик иш, сплэш экран турган пайт).
  if (!ready) return null;
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n must be used inside I18nProvider");
  return ctx;
}
