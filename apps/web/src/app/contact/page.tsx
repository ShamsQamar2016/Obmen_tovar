"use client";

import { useEffect, useState } from "react";
import { api, type FeedbackKind } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";

const KINDS: FeedbackKind[] = ["QUESTION", "PROBLEM", "IDEA"];

/** Админ билан алоқа: савол, муаммо ёки таклиф. Кирмаган одам ҳам ёза олади (жавоб учун алоқа билан). */
export default function ContactPage() {
  const { t } = useI18n();
  const { user } = useAuth();
  const [kind, setKind] = useState<FeedbackKind>("QUESTION");
  const [text, setText] = useState("");
  const [contact, setContact] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [bot, setBot] = useState<string | null>(null);

  useEffect(() => {
    api.config().then((c) => setBot(c.telegramBot)).catch(() => {});
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api.feedback({ kind, text: text.trim(), contact: contact.trim() || null });
      setSent(true);
      setText("");
    } catch (err) {
      setError(err instanceof Error ? err.message : t("common.error"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-xl">
      <h1 className="text-2xl font-bold">✉️ {t("contact.title")}</h1>
      <p className="mt-2 text-stone-600">{t("contact.intro")}</p>

      {sent ? (
        <div className="card mt-6 p-6 text-center">
          <p className="text-lg font-semibold">{t("contact.sent")}</p>
          <button className="btn-ghost mt-4" onClick={() => setSent(false)}>{t("contact.another")}</button>
        </div>
      ) : (
        <form onSubmit={submit} className="card mt-6 space-y-5 p-5">
          <fieldset>
            <legend className="mb-2 text-sm font-semibold text-stone-700">{t("contact.kind")}</legend>
            <div className="flex flex-wrap gap-2">
              {KINDS.map((k) => (
                <label
                  key={k}
                  className={`cursor-pointer rounded-full px-4 py-2 text-sm font-medium ring-1 transition ${
                    kind === k ? "bg-emerald-50 text-brand-dark ring-2 ring-brand" : "bg-white text-stone-700 ring-stone-200 hover:ring-stone-300"
                  }`}
                >
                  <input type="radio" name="kind" value={k} checked={kind === k} onChange={() => setKind(k)} className="sr-only" />
                  {t(`feedback.kind.${k}`)}
                </label>
              ))}
            </div>
          </fieldset>
          <label className="block">
            <span className="mb-1.5 block text-sm font-semibold text-stone-700">{t("contact.text")}</span>
            <textarea
              required
              minLength={5}
              maxLength={3000}
              rows={6}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={t("contact.textPlaceholder")}
              className="input min-h-36"
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-sm font-semibold text-stone-700">{t("contact.contact")}</span>
            <input
              required={!user}
              maxLength={120}
              value={contact}
              onChange={(e) => setContact(e.target.value)}
              placeholder={user?.email ?? "example@gmail.com / +998 90 123 45 67"}
              className="input"
            />
            <span className="mt-1 block text-xs text-stone-500">{t(user ? "contact.contactHintUser" : "contact.contactHint")}</span>
          </label>
          {error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
          <button className="btn-primary w-full justify-center" disabled={busy || text.trim().length < 5}>
            {busy ? "…" : t("contact.send")}
          </button>
        </form>
      )}

      {bot && (
        <p className="mt-5 text-center text-sm text-stone-500">
          {t("contact.telegram")}{" "}
          <a href={`https://t.me/${bot}`} target="_blank" rel="noopener noreferrer" className="font-semibold text-[#229ED9] hover:underline">
            @{bot}
          </a>
        </p>
      )}
    </div>
  );
}
