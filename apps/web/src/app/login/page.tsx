"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { EmailAuth } from "@/components/EmailAuth";
import { BrandMark } from "@/components/BrandMark";
import { GoogleButton } from "@/components/GoogleButton";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";

function LoginInner() {
  const router = useRouter();
  const params = useSearchParams();
  // Фақат ўз сайтимиз ичидаги манзилга қайтамиз (бошқа сайтга йўналтириб бўлмасин).
  const rawNext = params.get("next") ?? "";
  const next = rawNext.startsWith("/") && !rawNext.startsWith("//") ? rawNext : "/";
  const m = params.get("mode");
  const initialMode = m === "register" || m === "forgot" ? m : "login";
  const { user, signIn } = useAuth();
  const { t, lang } = useI18n();
  const [cfg, setCfg] = useState<Awaited<ReturnType<typeof api.config>> | null>(null);
  const [waiting, setWaiting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [devName, setDevName] = useState("");
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    api.config().then(setCfg).catch((e) => setError(e.message));
    return () => {
      if (timer.current) clearInterval(timer.current);
    };
  }, []);

  useEffect(() => {
    if (user) router.replace(next);
  }, [user, next, router]);

  async function telegramLogin() {
    setError(null);
    // Попап блокланмаслиги учун ойнани дарҳол очамиз, манзилни кейин берамиз.
    const win = window.open("about:blank", "_blank");
    try {
      const start = await api.loginStart();
      if (win) win.location.href = start.botUrl;
      else window.location.href = start.botUrl;
      setWaiting(true);
      const deadline = new Date(start.expiresAt).getTime();
      timer.current = setInterval(async () => {
        if (Date.now() > deadline) {
          clearInterval(timer.current!);
          setWaiting(false);
          setError(t("login.timeout"));
          return;
        }
        const s = await api.loginStatus(start.token).catch(() => null);
        if (s?.status === "ok") {
          clearInterval(timer.current!);
          signIn(s.token, s.user);
        } else if (s?.status === "expired") {
          clearInterval(timer.current!);
          setWaiting(false);
          setError(t("login.expired"));
        }
      }, 2000);
    } catch (e) {
      win?.close();
      setError(e instanceof Error ? e.message : t("common.error"));
    }
  }

  async function googleLogin(credential: string) {
    setError(null);
    try {
      const s = await api.googleLogin(credential);
      if (s.status === "ok") signIn(s.token, s.user);
    } catch (e) {
      setError(e instanceof Error ? e.message : t("login.googleFailed"));
    }
  }

  async function devLogin(e: React.FormEvent) {
    e.preventDefault();
    try {
      const s = await api.devLogin(devName, lang);
      if (s.status === "ok") signIn(s.token, s.user);
    } catch (e) {
      setError(e instanceof Error ? e.message : t("common.error"));
    }
  }

  return (
    <div className="mx-auto max-w-md">
      <div className="card p-6 text-center sm:p-8">
        <BrandMark size={64} className="mx-auto" />
        <h1 className="mt-3 text-2xl font-bold">{t("login.title")}</h1>
        <p className="mt-2 text-stone-600">{t("login.text")}</p>

        {cfg?.telegramBot && (
          <button onClick={telegramLogin} disabled={waiting} className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#229ED9] px-4 py-3 font-semibold text-white hover:bg-[#1b8cc2] disabled:opacity-70">
            {waiting ? t("login.waiting") : t("login.telegram")}
          </button>
        )}
        {cfg?.telegramBot && !waiting && <p className="mt-2 text-xs text-stone-500">{t("login.recommended")}</p>}
        {waiting && (
          <p className="mt-3 text-sm text-stone-500">{t("login.waitingHint")}</p>
        )}

        {cfg?.googleClientId && (
          <>
            {cfg.telegramBot && (
              <div className="my-5 flex items-center gap-3 text-xs uppercase tracking-wide text-stone-400">
                <span className="h-px flex-1 bg-stone-200" />
                {t("login.or")}
                <span className="h-px flex-1 bg-stone-200" />
              </div>
            )}
            <GoogleButton clientId={cfg.googleClientId} lang={lang} onCredential={googleLogin} onError={() => setError(t("login.googleFailed"))} />
            {cfg.telegramBot && <p className="mt-2 text-xs text-stone-500">{t("login.googleNote")}</p>}
          </>
        )}
        {error && <p className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        {cfg && (
          <>
            {(cfg.telegramBot || cfg.googleClientId) && (
              <div className="my-5 flex items-center gap-3 text-xs uppercase tracking-wide text-stone-400">
                <span className="h-px flex-1 bg-stone-200" />
                {t("login.or")}
                <span className="h-px flex-1 bg-stone-200" />
              </div>
            )}
            <div className={cfg.telegramBot || cfg.googleClientId ? "" : "mt-6"}>
              <EmailAuth initialMode={initialMode} mail={!!cfg.mail} onSignedIn={signIn} />
            </div>
          </>
        )}

        {cfg?.devLogin && (
          <form onSubmit={devLogin} className="mt-6 border-t border-stone-100 pt-6 text-left">
            <p className="mb-2 text-xs font-medium uppercase tracking-wide text-stone-400">{t("login.devTitle")}</p>
            <div className="flex gap-2">
              <input className="input" placeholder={t("login.devName")} value={devName} onChange={(e) => setDevName(e.target.value)} minLength={2} required />
              <button className="btn-ghost shrink-0">{t("nav.loginShort")}</button>
            </div>
          </form>
        )}

      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginInner />
    </Suspense>
  );
}
