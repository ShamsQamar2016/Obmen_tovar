"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";

function LoginInner() {
  const router = useRouter();
  const next = useSearchParams().get("next") || "/";
  const { user, signIn } = useAuth();
  const [cfg, setCfg] = useState<{ telegramBot: string | null; devLogin: boolean } | null>(null);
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
          setError("Вақт тугади. Қайтадан уриниб кўринг.");
          return;
        }
        const s = await api.loginStatus(start.token).catch(() => null);
        if (s?.status === "ok") {
          clearInterval(timer.current!);
          signIn(s.token, s.user);
        } else if (s?.status === "expired") {
          clearInterval(timer.current!);
          setWaiting(false);
          setError("Ҳавола эскирди. Қайтадан уриниб кўринг.");
        }
      }, 2000);
    } catch (e) {
      win?.close();
      setError(e instanceof Error ? e.message : "Хатолик");
    }
  }

  async function devLogin(e: React.FormEvent) {
    e.preventDefault();
    try {
      const s = await api.devLogin(devName);
      if (s.status === "ok") signIn(s.token, s.user);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Хатолик");
    }
  }

  return (
    <div className="mx-auto max-w-md">
      <div className="card p-6 text-center sm:p-8">
        <div className="text-5xl">📎</div>
        <h1 className="mt-3 text-2xl font-bold">Тизимга кириш</h1>
        <p className="mt-2 text-stone-600">
          Telegram орқали бир босишда киринг. Шу билан бирга таклифлар ва хабарлар Telegram'ингизга келадиган бўлади.
        </p>

        {cfg?.telegramBot && (
          <button onClick={telegramLogin} disabled={waiting} className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#229ED9] px-4 py-3 font-semibold text-white hover:bg-[#1b8cc2] disabled:opacity-70">
            {waiting ? "⏳ Telegram'да «Start» тугмасини босинг..." : "✈️ Telegram орқали кириш"}
          </button>
        )}
        {waiting && (
          <p className="mt-3 text-sm text-stone-500">
            Telegram очилмадими? Ботда <b>Start</b> тугмасини босгач, шу саҳифа ўзи янгиланади.
          </p>
        )}
        {cfg && !cfg.telegramBot && !cfg.devLogin && (
          <p className="mt-6 rounded-xl bg-amber-50 p-3 text-sm text-amber-800">Telegram бот ҳали созланмаган.</p>
        )}

        {cfg?.devLogin && (
          <form onSubmit={devLogin} className="mt-6 border-t border-stone-100 pt-6 text-left">
            <p className="mb-2 text-xs font-medium uppercase tracking-wide text-stone-400">Синов учун кириш (фақат локал)</p>
            <div className="flex gap-2">
              <input className="input" placeholder="Исмингиз" value={devName} onChange={(e) => setDevName(e.target.value)} minLength={2} required />
              <button className="btn-ghost shrink-0">Кириш</button>
            </div>
          </form>
        )}

        {error && <p className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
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
