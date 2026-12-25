"use client";

import { Icon } from "@/components/Icon";
import { MAX_REPORT_TEXT, type TKey } from "@obmen/shared";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, type ReportReason } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";

const REASONS: ReportReason[] = ["SPAM", "PROHIBITED", "FRAUD", "OFFENSIVE", "OTHER"];

/** «🚩 Шикоят қилиш»: эълон, фойдаланувчи ёки шарҳ устидан. Ўзиники бўлса кўринмайди; кирмаган одам аввал кириш саҳифасига ўтади. */
export function ReportButton({
  target,
  ownerId,
  small = false,
}: {
  target: { itemId: string } | { userId: string } | { reviewId: string };
  /** Шикоят қилинаётган нарсанинг эгаси (ўзиникига тугма кўрсатилмайди). */
  ownerId: string;
  small?: boolean;
}) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (loading || user?.id === ownerId) return null;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!reason) return;
    setBusy(true);
    setError(null);
    try {
      await api.report({ ...target, reason, text: text.trim() || null });
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("common.error"));
    } finally {
      setBusy(false);
    }
  }

  function close() {
    setOpen(false);
    setDone(false);
    setReason(null);
    setText("");
    setError(null);
  }

  return (
    <>
      <button
        type="button"
        onClick={() =>
          user ? setOpen(true) : router.push(`/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`)
        }
        aria-label={small ? t("report.button") : undefined}
        className={small ? "text-xs text-stone-400 hover:text-red-600" : "text-sm text-stone-500 hover:text-red-600 hover:underline"}
      >
        {small ? <Icon name="flag" className="h-4 w-4" /> : t("report.button")}
      </button>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-0 pb-[env(safe-area-inset-bottom)] sm:items-center sm:p-4" onClick={close}>
          <div className="w-full max-w-md rounded-t-2xl bg-white p-5 shadow-xl sm:rounded-2xl" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">{t("report.title")}</h2>
              <button type="button" onClick={close} className="text-2xl leading-none text-stone-400 hover:text-stone-700" aria-label={t("common.back")}>×</button>
            </div>
            {done ? (
              <>
                <p className="mt-4 rounded-xl bg-green-50 p-3 text-sm text-green-800">{t("report.sent")}</p>
                <button type="button" onClick={close} className="btn-ghost mt-4 w-full">OK</button>
              </>
            ) : (
              <form onSubmit={submit} className="mt-3 space-y-3">
                <p className="text-sm text-stone-600">{t("report.hint")}</p>
                <div className="space-y-1.5">
                  {REASONS.map((r) => (
                    <label key={r} className={`flex cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2.5 text-sm ${reason === r ? "border-red-300 bg-red-50" : "border-stone-200 hover:bg-stone-50"}`}>
                      <input type="radio" name="reason" value={r} checked={reason === r} onChange={() => setReason(r)} className="accent-red-600" />
                      {t(`report.reason.${r}` as TKey)}
                    </label>
                  ))}
                </div>
                <textarea className="input min-h-20" placeholder={t("report.text")} value={text} onChange={(e) => setText(e.target.value)} maxLength={MAX_REPORT_TEXT} />
                {error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
                <button className="btn-primary w-full !bg-red-600 hover:!bg-red-700" disabled={!reason || busy}>
                  {busy ? t("common.loading") : t("report.submit")}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
}
