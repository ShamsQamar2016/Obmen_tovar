"use client";

import type { Lang } from "@obmen/shared";
import { useEffect, useRef, useState } from "react";

/* Google Identity Services: Google'нинг ўз тугмаси. Босилганда Google ойнаси очилади ва ID token қайтади. */

interface GoogleId {
  initialize(o: { client_id: string; callback: (r: { credential?: string }) => void; ux_mode?: "popup"; auto_select?: boolean; itp_support?: boolean }): void;
  renderButton(el: HTMLElement, o: Record<string, unknown>): void;
}
declare global {
  interface Window {
    google?: { accounts: { id: GoogleId } };
  }
}

const SRC = "https://accounts.google.com/gsi/client";
let loading: Promise<void> | null = null;
function loadGsi(): Promise<void> {
  if (window.google?.accounts?.id) return Promise.resolve();
  loading ??= new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = SRC;
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => {
      loading = null;
      reject(new Error("gsi"));
    };
    document.head.appendChild(s);
  });
  return loading;
}

// Тугмадаги ёзув тили (Google ўзи таржима қилади).
const LOCALE: Record<Lang, string> = { uz: "uz", oz: "uz", ru: "ru", en: "en", zh: "zh_CN" };

export function GoogleButton({ clientId, lang, onCredential, onError }: { clientId: string; lang: Lang; onCredential: (c: string) => void; onError: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const cb = useRef({ onCredential, onError });
  cb.current = { onCredential, onError };
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    loadGsi()
      .then(() => {
        const el = ref.current;
        const gid = window.google?.accounts.id;
        if (cancelled || !el || !gid) return;
        gid.initialize({
          client_id: clientId,
          ux_mode: "popup",
          auto_select: false,
          itp_support: true,
          callback: (r) => (r.credential ? cb.current.onCredential(r.credential) : cb.current.onError()),
        });
        el.innerHTML = "";
        gid.renderButton(el, {
          type: "standard",
          theme: "outline",
          size: "large",
          text: "continue_with",
          shape: "rectangular",
          logo_alignment: "center",
          width: Math.min(Math.max(el.offsetWidth, 200), 400),
          locale: LOCALE[lang],
        });
      })
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, [clientId, lang]);

  if (failed) return null;
  return <div ref={ref} className="flex min-h-[44px] w-full justify-center" />;
}
