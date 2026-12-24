import { DEFAULT_LANG, isLang, makeT, type Lang, type T } from "@obmen/shared";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { kv, setApiLang } from "./api";
import { calm } from "./calm";

const LANG_KEY = "obmen_lang";

interface I18n {
  lang: Lang;
  t: T;
  setLang: (l: Lang) => void;
}

/** Матнларни эмоджисиз беради: иловада уларнинг ўрнида расм ва белгилар турибди. */
const calmT = (lang: Lang): T => {
  const t = makeT(lang);
  return (key, params) => calm(t(key, params));
};

const I18nContext = createContext<I18n | null>(null);

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>(DEFAULT_LANG); // Биринчи очилишда ҳар доим ўзбекча (кирилл)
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

  const value = useMemo(() => ({ lang, t: calmT(lang), setLang }), [lang, setLang]);
  // Тил аниқ бўлмагунча ҳеч нарса кўрсатмаймиз (бир лаҳзалик иш, сплэш экран турган пайт).
  if (!ready) return null;
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n must be used inside I18nProvider");
  return ctx;
}
