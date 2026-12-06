"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";

/** Платформа 16 ёшдан катталар учун: кирган, лекин ҳали тасдиқламаган фойдаланувчидан бир марта сўралади. */
export function AgeGate() {
  const { user, setUser, signOut } = useAuth();
  const { t } = useI18n();
  const pathname = usePathname();
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);

  // Шартлар ва махфийлик саҳифаларини ўқиш учун ойна ёпилади.
  if (!user || user.ageConfirmed || pathname === "/terms" || pathname === "/privacy" || pathname === "/delete-account") return null;

  async function confirm() {
    setBusy(true);
    try {
      setUser(await api.updateMe({ ageConfirmed: true }));
    } catch (e) {
      alert(e instanceof Error ? e.message : t("common.error"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/60 p-4" role="dialog" aria-modal="true" aria-labelledby="age-title">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
        <h2 id="age-title" className="text-xl font-bold">🔞 {t("age.title")}</h2>
        <p className="mt-2 text-stone-700">{t("age.text")}</p>
        <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-xl bg-emerald-50 p-3 ring-1 ring-emerald-200">
          <input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0 accent-brand" checked={checked} onChange={(e) => setChecked(e.target.checked)} />
          <span className="font-medium text-stone-900">{t("age.check")}</span>
        </label>
        <Link href="/terms" target="_blank" className="mt-2 inline-block text-sm text-brand-dark underline">
          {t("age.terms")}
        </Link>
        <button className="btn-primary mt-4 w-full justify-center py-3 text-base" disabled={!checked || busy} onClick={confirm}>
          {t("age.continue")}
        </button>
        <p className="mt-4 text-center text-sm text-stone-500">
          {t("age.under")}{" "}
          <button className="font-medium text-stone-700 underline" onClick={signOut}>{t("profile.logout")}</button>
        </p>
      </div>
    </div>
  );
}
