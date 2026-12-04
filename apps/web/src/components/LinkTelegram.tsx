"use client";

import type { Me } from "@obmen/shared";
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import { useI18n } from "@/lib/i18n";

/** Google орқали кирганлар учун: ҳисобга Telegram'ни улаш (хабарномалар Telegram'га келиши учун). */
export function LinkTelegram({ onLinked }: { onLinked: (u: Me) => void }) {
  const { t } = useI18n();
  const [waiting, setWaiting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => () => {
    if (timer.current) clearInterval(timer.current);
  }, []);

  async function start() {
    setError(null);
    const win = window.open("about:blank", "_blank");
    try {
      const s = await api.telegramLink();
      if (win) win.location.href = s.botUrl;
      else window.location.href = s.botUrl;
      setWaiting(true);
      const deadline = new Date(s.expiresAt).getTime();
      timer.current = setInterval(async () => {
        if (Date.now() > deadline) {
          clearInterval(timer.current!);
          setWaiting(false);
          setError(t("login.timeout"));
          return;
        }
        const me = await api.me().catch(() => null);
        if (me?.telegramLinked) {
          clearInterval(timer.current!);
          setWaiting(false);
          onLinked(me);
        }
      }, 2500);
    } catch (e) {
      win?.close();
      setError(e instanceof Error ? e.message : t("common.error"));
    }
  }

  return (
    <div className="card flex flex-col gap-3 border-[#229ED9]/30 bg-sky-50/60 p-4 sm:flex-row sm:items-center">
      <p className="flex-1 text-sm text-stone-700">{waiting ? t("profile.linkWaiting") : t("profile.linkTelegramHint")}</p>
      <button onClick={start} disabled={waiting} className="inline-flex items-center justify-center rounded-xl bg-[#229ED9] px-4 py-2.5 font-semibold text-white hover:bg-[#1b8cc2] disabled:opacity-70">
        {t("profile.linkTelegram")}
      </button>
      {error && <p className="text-sm text-red-700">{error}</p>}
    </div>
  );
}
