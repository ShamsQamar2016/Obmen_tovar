"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ApiError } from "./api";
import { useAuth } from "./auth";

/** Оддий маълумот юклаш хуки. */
export function useLoad<T>(fn: () => Promise<T>, deps: unknown[] = [], initial: T | null = null) {
  const [data, setData] = useState<T | null>(initial);
  const [error, setError] = useState<string | null>(null);
  /** Сервер «топилмади» (404) деди: ўчирилган эълон, нотўғри ҳавола. Қайта уриниш фойдасиз. */
  const [notFound, setNotFound] = useState(false);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      setData(await fn());
      setError(null);
      setNotFound(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error");
      setNotFound(e instanceof ApiError && e.status === 404);
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { data, error, notFound, loading, reload, setData };
}

/** Кирмаган фойдаланувчини кириш саҳифасига юборади. */
export function useRequireAuth() {
  const { user, loading } = useAuth();
  const router = useRouter();
  useEffect(() => {
    if (!loading && !user) {
      router.replace(`/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`);
    }
  }, [loading, user, router]);
  return { user, loading };
}
