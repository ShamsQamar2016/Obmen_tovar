import { useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { ApiError } from "./api";

/** Экран очилганда (ва ҳар сафар қайта фокусланганда) маълумотни юклайди. */
export function useFocusLoad<T>(fn: () => Promise<T>, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** Сервер «топилмади» (404) деди: ўчирилган эълон, эски ҳавола. Қайта уриниш фойдасиз. */
  const [notFound, setNotFound] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const fnRef = useRef(fn);
  fnRef.current = fn;

  const load = useCallback(async (asRefresh = false) => {
    if (asRefresh) setRefreshing(true);
    try {
      setData(await fnRef.current());
      setError(null);
      setNotFound(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setNotFound(e instanceof ApiError && e.status === 404);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [load, ...deps]),
  );

  return { data, setData, error, notFound, loading, refreshing, reload: () => load(true) };
}
