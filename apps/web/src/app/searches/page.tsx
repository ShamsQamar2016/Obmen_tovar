"use client";

import { Icon } from "@/components/Icon";
import { searchLabel } from "@obmen/shared";
import Link from "next/link";
import { Empty, ErrorBox, Spinner } from "@/components/ui";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useLoad } from "@/lib/hooks";
import { useI18n } from "@/lib/i18n";

/** «Хабар бериладиган қидирувлар»: рўйхат ва ўчириш (Telegram хабаридаги «🔕 Хабарларни созлаш» шу ерга олиб келади). */
export default function SearchesPage() {
  const { user, loading: authLoading } = useAuth();
  const { t, lang } = useI18n();
  const { data, error, loading, reload, setData } = useLoad(() => (user ? api.searches() : Promise.resolve([])), [user?.id]);

  if (authLoading) return <Spinner />;
  if (!user) {
    return (
      <div className="mx-auto max-w-md py-10 text-center">
        <h1 className="text-2xl font-bold">{t("alerts.title")}</h1>
        <p className="mt-2 text-stone-600">{t("alerts.hint")}</p>
        <Link href="/login?next=%2Fsearches" className="btn-primary mt-6 w-full justify-center">{t("nav.login")}</Link>
      </div>
    );
  }
  if (loading && !data) return <Spinner />;
  if (error) return <ErrorBox message={error} onRetry={reload} />;

  async function remove(id: string) {
    if (!confirm(t("alerts.deleteConfirm"))) return;
    await api.deleteSearch(id);
    setData((data ?? []).filter((s) => s.id !== id));
  }

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="mb-2 text-2xl font-bold">{t("alerts.title")}</h1>
      <p className="mb-5 text-sm text-stone-600">{t("alerts.hint")}</p>
      {!user.telegramLinked && (
        <p className="mb-5 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
          <Link href="/profile" className="font-semibold underline">{t("alerts.needTelegram")}</Link>
        </p>
      )}
      {!data?.length ? (
        <Empty title={t("alerts.empty")} text="" action={<Link href="/" className="btn-primary">{t("nav.home")}</Link>} />
      ) : (
        <ul className="space-y-2">
          {data.map((s) => (
            <li key={s.id} className="card flex items-center gap-3 p-4">
              <Icon name="bell" />
              <span className="min-w-0 flex-1 break-words font-medium">{searchLabel(s, lang)}</span>
              <button className="btn-ghost !px-3 !py-1.5 text-sm text-red-700" onClick={() => void remove(s.id)}>
                {t("alerts.delete")}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
