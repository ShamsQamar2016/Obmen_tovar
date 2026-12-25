"use client";

import type { Me } from "@obmen/shared";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { ApiError, api, getToken, setToken } from "./api";
import { useI18n } from "./i18n";

interface AuthState {
  user: Me | null;
  loading: boolean;
  signIn: (token: string, user: Me) => void;
  signOut: () => void;
  refresh: () => Promise<void>;
  setUser: (u: Me) => void;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const { lang } = useI18n();
  const [user, setUser] = useState<Me | null>(null);
  const [loading, setLoading] = useState(true);

  const retry = useRef<ReturnType<typeof setTimeout>>(undefined);

  const refresh = useCallback(async () => {
    clearTimeout(retry.current);
    if (!getToken()) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      setUser(await api.me());
      setLoading(false);
    } catch (e) {
      // Интернет узилди ёки сервер жавоб бермади: бу «чиқиб кетди» дегани эмас. Кириш саҳифасига ҳайдамасдан,
      // бир оздан кейин яна сўраймиз. Аввал юкланган фойдаланувчи ҳам жойида қолади.
      if (getToken() && e instanceof ApiError && (e.status === 0 || e.status >= 500)) {
        retry.current = setTimeout(() => void refresh(), 4000);
        return;
      }
      setUser(null);
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
    return () => clearTimeout(retry.current);
  }, [refresh]);

  // Сайтда танланган тилни серверга ҳам ёзамиз: Telegram хабарлари шу тилда келади.
  useEffect(() => {
    if (user && user.lang !== lang) {
      api.updateMe({ lang }).then(setUser).catch(() => {});
    }
  }, [user, lang]);

  const signIn = (token: string, u: Me) => {
    setToken(token);
    setUser(u);
  };
  const signOut = () => {
    setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, signIn, signOut, refresh, setUser }}>{children}</AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
