import type { Me } from "@obmen/shared";
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api, loadToken, saveToken } from "./api";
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

  useEffect(() => {
    (async () => {
      try {
        if (await loadToken()) setUser(await api.me());
      } catch {
        await saveToken(null);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  // Иловада танланган тилни серверга ҳам ёзамиз: Telegram хабарлари шу тилда келади.
  useEffect(() => {
    if (user && user.lang !== lang) {
      api.updateMe({ lang }).then(setUser).catch(() => {});
    }
  }, [user, lang]);

  const signIn = useCallback(async (token: string, u: Me) => {
    await saveToken(token);
    setUser(u);
  }, []);
  const signOut = useCallback(async () => {
    await saveToken(null);
    setUser(null);
  }, []);

  return <AuthContext.Provider value={{ user, loading, signIn, signOut, setUser }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
