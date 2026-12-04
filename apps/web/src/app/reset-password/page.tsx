"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";

function ResetInner() {
  const token = useSearchParams().get("token") ?? "";
  const router = useRouter();
  const { signIn } = useAuth();
  const { t } = useI18n();
  const [password, setPassword] = useState("");
  const [password2, setPassword2] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (password.length < 8) return setError(t("login.passwordShort"));
    if (password !== password2) return setError(t("login.passwordMismatch"));
    setBusy(true);
    try {
      const s = await api.resetPassword(token, password);
      if (s.status === "ok") {
        signIn(s.token, s.user);
        setDone(true);
        setTimeout(() => router.replace("/"), 1500);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t("common.error"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-md">
      <div className="card p-6 sm:p-8">
        <h1 className="text-2xl font-bold">{t("reset.title")}</h1>
        {!token ? (
          <p className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{t("err.linkInvalid")}</p>
        ) : done ? (
          <p className="mt-4 rounded-xl bg-green-50 p-3 text-sm text-green-800">{t("reset.done")}</p>
        ) : (
          <form onSubmit={submit} className="mt-5 space-y-3">
            <div>
              <label className="label" htmlFor="rp-1">{t("login.password")}</label>
              <input id="rp-1" className="input" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} minLength={8} maxLength={128} required />
              <p className="mt-1 text-xs text-stone-500">{t("login.passwordHint")}</p>
            </div>
            <div>
              <label className="label" htmlFor="rp-2">{t("login.password2")}</label>
              <input id="rp-2" className="input" type="password" autoComplete="new-password" value={password2} onChange={(e) => setPassword2(e.target.value)} maxLength={128} required />
            </div>
            {error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
            <button className="btn-primary w-full" disabled={busy}>{busy ? t("common.loading") : t("reset.submit")}</button>
          </form>
        )}
        {!done && (
          <p className="mt-4 text-center text-sm">
            <Link href="/login?mode=forgot" className="text-stone-500 hover:text-stone-800 hover:underline">{t("login.forgot")}</Link>
          </p>
        )}
      </div>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense>
      <ResetInner />
    </Suspense>
  );
}
