"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Spinner } from "@/components/ui";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";

/** Ҳисобни бутунлай ўчириш: огоҳлантириш, тасдиқ белгиси ва тугма. Кирмаган одамга — кириш ҳаволаси. */
export function DeleteAccount() {
  const { t } = useI18n();
  const router = useRouter();
  const { user, loading, signOut } = useAuth();
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [bot, setBot] = useState("obmen_tovar_bot");

  useEffect(() => {
    api.config().then((c) => c.telegramBot && setBot(c.telegramBot)).catch(() => {});
  }, []);

  async function remove() {
    setBusy(true);
    setError(null);
    try {
      await api.deleteAccount();
      signOut();
      setDone(true);
      setTimeout(() => router.push("/"), 2500);
    } catch (e) {
      setError(e instanceof Error ? e.message : t("common.error"));
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-xl">
      <h1 className="mb-4 text-2xl font-bold">{t("account.deleteTitle")}</h1>
      <div className="card space-y-4 p-5 sm:p-6">
        {done ? (
          <p className="rounded-xl bg-emerald-50 p-3 text-emerald-800">{t("account.deleteDone")}</p>
        ) : (
          <>
            <p className="text-stone-700">{t("account.deleteText")}</p>
            <p className="font-semibold text-red-600">{t("account.deleteWarn")}</p>
            {loading ? (
              <Spinner />
            ) : user ? (
              <>
                <label className="flex items-start gap-3 rounded-xl bg-red-50 p-3">
                  <input type="checkbox" className="mt-0.5 h-5 w-5 accent-red-600" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
                  <span className="text-sm text-stone-700">{t("account.deleteAgree", { name: user.name })}</span>
                </label>
                {error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={!agree || busy}
                    onClick={remove}
                    className="inline-flex items-center justify-center rounded-xl bg-red-600 px-4 py-2.5 font-semibold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {busy ? t("common.loading") : t("account.deleteConfirm")}
                  </button>
                  <Link href="/profile" className="btn-ghost">{t("common.back")}</Link>
                </div>
              </>
            ) : (
              <Link href={`/login?next=${encodeURIComponent("/delete-account")}`} className="btn-primary">
                {t("account.deleteLogin")}
              </Link>
            )}
            <p className="text-sm text-stone-500">{t("account.deleteBot", { bot })}</p>
          </>
        )}
      </div>
    </div>
  );
}
