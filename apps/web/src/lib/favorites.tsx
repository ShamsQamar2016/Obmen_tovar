"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { api } from "./api";
import { useAuth } from "./auth";
import { haptic } from "./haptics";
import { useI18n } from "./i18n";

/** Кирмасдан юракча босилса: кириб бўлгач ўша эълон сараланганларга қўшилади. */
const PENDING_KEY = "obmen_pending_fav";

interface FavState {
  ids: Set<string>;
  /** ID'лар сервердан юкландими (сараланганлар саҳифаси учун). */
  ready: boolean;
  isFav: (id: string) => boolean;
  toggle: (id: string) => void;
}

const FavContext = createContext<FavState | null>(null);

export function FavoritesProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [ids, setIds] = useState<Set<string>>(new Set());
  const [ready, setReady] = useState(false);
  const [prompt, setPrompt] = useState(false);
  const busy = useRef(new Set<string>());

  useEffect(() => {
    setReady(false);
    if (!user) {
      setIds(new Set());
      return;
    }
    let alive = true;
    (async () => {
      const pending = sessionStorage.getItem(PENDING_KEY);
      if (pending) {
        sessionStorage.removeItem(PENDING_KEY);
        await api.setFavorite(pending, true).catch(() => {});
      }
      const list = await api.favoriteIds().catch(() => null);
      if (alive && list) {
        setIds(new Set(list));
        setReady(true);
      }
    })();
    return () => {
      alive = false;
    };
  }, [user?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggle = useCallback(
    (id: string) => {
      if (!user) {
        sessionStorage.setItem(PENDING_KEY, id);
        setPrompt(true);
        return;
      }
      if (busy.current.has(id)) return;
      busy.current.add(id);
      const on = !ids.has(id);
      const apply = (value: boolean) =>
        setIds((prev) => {
          const next = new Set(prev);
          if (value) next.add(id);
          else next.delete(id);
          return next;
        });
      apply(on);
      if (on) haptic.success();
      else haptic.tap();
      api
        .setFavorite(id, on)
        .catch(() => {
          apply(!on);
          haptic.error();
        })
        .finally(() => busy.current.delete(id));
    },
    [user, ids],
  );

  const close = () => {
    sessionStorage.removeItem(PENDING_KEY);
    setPrompt(false);
  };

  return (
    <FavContext.Provider value={{ ids, ready, isFav: (id) => ids.has(id), toggle }}>
      {children}
      {prompt && <FavLoginPrompt onClose={close} onGo={() => setPrompt(false)} />}
    </FavContext.Provider>
  );
}

export function useFavorites() {
  const ctx = useContext(FavContext);
  if (!ctx) throw new Error("useFavorites must be used inside FavoritesProvider");
  return ctx;
}

export function HeartIcon({ filled, className = "h-5 w-5" }: { filled: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth={2} strokeLinejoin="round" aria-hidden>
      <path d="M12 20.5s-7.5-4.6-9.3-9.4C1.5 7.8 3.6 4.5 7 4.5c2 0 3.4 1.1 5 3 1.6-1.9 3-3 5-3 3.4 0 5.5 3.3 4.3 6.6-1.8 4.8-9.3 9.4-9.3 9.4Z" />
    </svg>
  );
}

/** Юракча тугмаси. `variant="overlay"` — расм устида, оқ доирада. */
export function HeartButton({ itemId, variant = "overlay", size, className = "" }: { itemId: string; variant?: "overlay" | "plain"; size?: "small"; className?: string }) {
  const { isFav, toggle } = useFavorites();
  const { t } = useI18n();
  const on = isFav(itemId);
  const label = on ? t("fav.remove") : t("fav.add");
  return (
    <button
      type="button"
      data-haptic="off"
      aria-pressed={on}
      aria-label={label}
      title={label}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        toggle(itemId);
      }}
      className={`flex items-center justify-center transition active:scale-90 ${
        variant === "overlay"
          ? size === "small"
            ? "h-9 w-9 rounded-full bg-white/85 hover:bg-white"
            : "h-9 w-9 rounded-full bg-white/90 shadow-md shadow-black/10 backdrop-blur hover:bg-white"
          : "h-11 w-11 rounded-xl ring-1 ring-stone-200 hover:bg-stone-50"
      } ${on ? "text-rose-500" : "text-stone-700"} ${className}`}
    >
      <HeartIcon filled={on} className={variant === "overlay" ? (size === "small" ? "h-[18px] w-[18px]" : "h-5 w-5") : "h-6 w-6"} />
    </button>
  );
}

function FavLoginPrompt({ onClose, onGo }: { onClose: () => void; onGo: () => void }) {
  const { t } = useI18n();
  const pathname = usePathname();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 pb-[env(safe-area-inset-bottom)] sm:items-center sm:p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="fav-prompt-title"
        className="relative w-full max-w-md rounded-t-3xl bg-white p-6 pb-8 text-center shadow-2xl sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button onClick={onClose} aria-label={t("fav.promptLater")} className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full text-xl text-stone-500 hover:bg-stone-100">
          ×
        </button>
        <div className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-rose-50 text-rose-500">
          <HeartIcon filled className="h-10 w-10" />
        </div>
        <h2 id="fav-prompt-title" className="text-xl font-bold">{t("fav.promptTitle")}</h2>
        <p className="mt-2 text-stone-600">{t("fav.promptText")}</p>
        <Link href={`/login?next=${encodeURIComponent(pathname || "/")}`} onClick={onGo} className="btn-primary mt-6 w-full justify-center">
          {t("fav.promptLogin")}
        </Link>
        <button onClick={onClose} className="btn-ghost mt-2 w-full justify-center">
          {t("fav.promptLater")}
        </button>
      </div>
    </div>
  );
}
