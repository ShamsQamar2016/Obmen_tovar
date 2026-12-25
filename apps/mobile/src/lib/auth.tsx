import type { Me } from "@obmen/shared";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import { ApiError, api, loadToken, saveToken } from "./api";
import { useI18n } from "./i18n";

interface AuthState {
  user: Me | null;
  loading: boolean;
  signIn: (token: string, user: Me) => Promise<void>;
  signOut: () => Promise<void>;
  setUser: (u: Me) => void;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const { lang } = useI18n();
  const [user, setUser] = useState<Me | null>(null);
  const [loading, setLoading] = useState(true);

  /** Сақланган калит текширилди (ёки одам ўзи кирди): энди қайта уринилмайди. */
  const settled = useRef(false);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let busy = false;
    const check = async () => {
      if (settled.current || busy) return;
      clearTimeout(timer);
      busy = true;
      try {
        const me = (await loadToken()) ? await api.me() : null;
        if (settled.current) return;
        settled.current = true;
        if (me) setUser(me);
        setLoading(false);
      } catch (e) {
        if (settled.current) return;
        // Калитни фақат сервер рад этса ўчирамиз. Интернет йўқлиги ёки сервер хатоси «ҳисобдан чиқди» дегани
        // эмас: калит қолади ва бир оздан кейин (ёки илова қайта очилганда) яна сўраймиз.
        if (e instanceof ApiError && (e.status === 401 || e.code === "user_blocked")) {
          settled.current = true;
          await saveToken(null);
          setLoading(false);
        } else timer = setTimeout(() => void check(), 5000);
      } finally {
        busy = false;
      }
    };
    void check();
    const sub = AppState.addEventListener("change", (st) => st === "active" && void check());
    return () => {
      clearTimeout(timer);
      sub.remove();
    };
  }, []);

  // Иловада танланган тилни серверга ҳам ёзамиз: Telegram хабарлари шу тилда келади.
  useEffect(() => {
    if (user && user.lang !== lang) {
      api.updateMe({ lang }).then(setUser).catch(() => {});
    }
  }, [user, lang]);

  const signIn = useCallback(async (token: string, u: Me) => {
    settled.current = true;
    await saveToken(token);
    setUser(u);
    setLoading(false);
  }, []);
  const signOut = useCallback(async () => {
    settled.current = true;
    await saveToken(null);
    setUser(null);
    setLoading(false);
  }, []);

  return <AuthContext.Provider value={{ user, loading, signIn, signOut, setUser }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
