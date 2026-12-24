"use client";

import { Icon } from "@/components/Icon";
import type { LoginStatus, Me } from "@obmen/shared";
import Link from "next/link";
import { useState } from "react";
import { api } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { PRIVACY, TERMS } from "@/lib/legal";

export type EmailMode = "login" | "register" | "forgot";

/** Почта ва пароль билан кириш, рўйхатдан ўтиш ва паролни тиклаш сўрови. */
export function EmailAuth({
  initialMode = "login",
  mail = true,
  onSignedIn,
}: {
  initialMode?: EmailMode;
  /** Почта уланганми: уланмаган бўлса тиклаш ҳаволаси фақат Telegram'га боради. */
  mail?: boolean;
  onSignedIn: (token: string, user: Me) => void;
}) {
  const { t, lang } = useI18n();
  const [mode, setMode] = useState<EmailMode>(initialMode);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [password2, setPassword2] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  function switchTo(m: EmailMode) {
    setMode(m);
    setError(null);
    setSent(false);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (mode === "register") {
      if (password.length < 8) return setError(t("login.passwordShort"));
      if (password !== password2) return setError(t("login.passwordMismatch"));
    }
    setBusy(true);
    try {
      if (mode === "forgot") {
        await api.forgotPassword(email);
        setSent(true);
        return;
      }
      const s: LoginStatus =
        mode === "register"
          ? await api.register({ name, email, password, phone: phone.trim() || null, lang })
          : await api.passwordLogin(email, password);
      if (s.status === "ok") onSignedIn(s.token, s.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("common.error"));
    } finally {
      setBusy(false);
    }
  }

  const tab = (m: EmailMode, label: string) => (
    <button
      type="button"
      onClick={() => switchTo(m)}
      aria-pressed={mode === m}
      className={`flex-1 rounded-lg px-3 py-2 text-sm font-semibold transition ${mode === m ? "bg-white text-stone-900 shadow-sm" : "text-stone-500 hover:text-stone-800"}`}
    >
      {label}
    </button>
  );

  const pwType = show ? "text" : "password";

  return (
    <div className="text-left">
      <p className="mb-3 text-center text-sm font-semibold text-stone-700">{t("login.emailTitle")}</p>

      {mode === "forgot" ? (
        <div className="mb-4">
          <h2 className="text-lg font-bold">{t("forgot.title")}</h2>
          <p className="mt-1 text-sm text-stone-600">{t(mail ? "forgot.text" : "forgot.textTg")}</p>
        </div>
      ) : (
        <div className="mb-4 flex gap-1 rounded-xl bg-stone-100 p-1">
          {tab("login", t("login.tabLogin"))}
          {tab("register", t("login.tabRegister"))}
        </div>
      )}

      {sent ? (
        <p className="rounded-xl bg-green-50 p-3 text-sm text-green-800">{t(mail ? "forgot.sent" : "forgot.sentTg")}</p>
      ) : (
        <form onSubmit={submit} className="space-y-3">
          {mode === "register" && (
            <div>
              <label className="label" htmlFor="ea-name">{t("login.name")}</label>
              <input id="ea-name" className="input" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} minLength={2} maxLength={60} required />
            </div>
          )}
          <div>
            <label className="label" htmlFor="ea-email">{t("login.email")}</label>
            <input id="ea-email" className="input" type="email" inputMode="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={200} required />
          </div>
          {mode === "register" && (
            <div>
              <label className="label" htmlFor="ea-phone">{t("login.phone")}</label>
              <input id="ea-phone" className="input" type="tel" inputMode="tel" autoComplete="tel" placeholder="+998 90 123 45 67" value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={20} pattern="\+?[0-9 ()\-]{7,20}" />
            </div>
          )}
          {mode !== "forgot" && (
            <div>
              <label className="label" htmlFor="ea-pw">{t("login.password")}</label>
              <div className="relative">
                <input
                  id="ea-pw"
                  className="input pr-11"
                  type={pwType}
                  autoComplete={mode === "register" ? "new-password" : "current-password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  minLength={mode === "register" ? 8 : 1}
                  maxLength={128}
                  required
                />
                <button type="button" onClick={() => setShow((v) => !v)} aria-label={t("login.showPassword")} title={t("login.showPassword")} className="absolute inset-y-0 right-0 px-3 text-stone-400 hover:text-stone-700">
                  <Icon name={show ? "eyeOff" : "eye"} className="h-5 w-5" />
                </button>
              </div>
              {mode === "register" && <p className="mt-1 text-xs text-stone-500">{t("login.passwordHint")}</p>}
            </div>
          )}
          {mode === "register" && (
            <div>
              <label className="label" htmlFor="ea-pw2">{t("login.password2")}</label>
              <input id="ea-pw2" className="input" type={pwType} autoComplete="new-password" value={password2} onChange={(e) => setPassword2(e.target.value)} maxLength={128} required />
            </div>
          )}

          {mode === "register" && (
            <p className="text-xs text-stone-500">
              {t("login.agree")}{" "}
              <Link href="/terms" target="_blank" className="text-brand hover:underline">{TERMS[lang].title}</Link>
              {" · "}
              <Link href="/privacy" target="_blank" className="text-brand hover:underline">{PRIVACY[lang].title}</Link>
            </p>
          )}

          {error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}

          <button className="btn-primary w-full" disabled={busy}>
            {busy ? t("common.loading") : mode === "register" ? t("login.tabRegister") : mode === "forgot" ? t("forgot.submit") : t("login.tabLogin")}
          </button>
        </form>
      )}

      <div className="mt-3 text-center text-sm">
        {mode === "login" && (
          <button type="button" onClick={() => switchTo("forgot")} className="text-stone-500 hover:text-stone-800 hover:underline">
            {t("login.forgot")}
          </button>
        )}
        {mode === "forgot" && (
          <button type="button" onClick={() => switchTo("login")} className="text-stone-500 hover:text-stone-800 hover:underline">
            ← {t("common.back")}
          </button>
        )}
      </div>
    </div>
  );
}
