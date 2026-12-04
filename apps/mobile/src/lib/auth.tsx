import type { Me } from "@obmen/shared";
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api, loadToken, saveToken } from "./api";

interface AuthState {
  user: Me | null;
  loading: boolean;
  signIn: (token: string, user: Me) => Promise<void>;
  signOut: () => Promise<void>;
  setUser: (u: Me) => void;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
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
