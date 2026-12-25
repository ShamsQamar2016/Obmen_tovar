"use client";

import { Icon } from "@/components/Icon";
import { formatDate, timeAgo, type TKey } from "@obmen/shared";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { ItemPhoto } from "@/components/ItemCard";
import { Stars } from "@/components/Reviews";
import { ErrorBox, ItemBadge, Spinner } from "@/components/ui";
import { api, type AdminFeedback, type AdminReport, type AdminUser } from "@/lib/api";
import { useLoad, useRequireAuth } from "@/lib/hooks";
import { useI18n } from "@/lib/i18n";

const TABS = ["stats", "feedback", "reports", "users", "items"] as const;
type Tab = (typeof TABS)[number];
const TAB_LABEL: Record<Tab, TKey> = { stats: "admin.tabStats", feedback: "admin.tabFeedback", reports: "admin.tabReports", users: "admin.tabUsers", items: "admin.tabItems" };

/** Амални бажариб, хатони кўрсатади ва рўйхатни янгилайди. */
function useAction(reload: () => void) {
  const { t } = useI18n();
  const [busy, setBusy] = useState(false);
  return {
    busy,
    run: async (fn: () => Promise<unknown>, confirmText?: string) => {
      if (confirmText && !confirm(confirmText)) return;
      setBusy(true);
      try {
        await fn();
        reload();
      } catch (e) {
        alert(e instanceof Error ? e.message : t("common.error"));
      } finally {
        setBusy(false);
      }
    },
  };
}

function AdminInner() {
  const { user, loading } = useRequireAuth();
  const { t } = useI18n();
  const params = useSearchParams();
  const router = useRouter();
  const raw = params.get("tab");
  const tab: Tab = TABS.includes(raw as Tab) ? (raw as Tab) : "stats";

  if (loading || !user) return <Spinner />;
  if (!user.isAdmin) return <ErrorBox message={t("err.forbidden")} />;

  return (
    <div>
      <h1 className="mb-4 text-2xl font-bold">{t("admin.title")}</h1>
      <div className="mb-5 grid grid-cols-2 gap-1 rounded-xl bg-stone-100 p-1 sm:flex">
        {TABS.map((id) => (
          <button
            key={id}
            onClick={() => router.replace(`/admin?tab=${id}`)}
            className={`flex-1 rounded-lg px-3 py-2 text-sm font-semibold transition ${tab === id ? "bg-white text-stone-900 shadow-sm" : "text-stone-500 hover:text-stone-800"}`}
          >
            {t(TAB_LABEL[id])}
          </button>
        ))}
      </div>
      {tab === "stats" && <StatsTab />}
      {tab === "feedback" && <FeedbackTab />}
      {tab === "reports" && <ReportsTab />}
      {tab === "users" && <UsersTab />}
      {tab === "items" && <ItemsTab />}
    </div>
  );
}

function StatsTab() {
  const { t } = useI18n();
  const { data, error, loading, reload } = useLoad(() => api.admin.stats(), []);
  if (loading && !data) return <Spinner />;
  if (error) return <ErrorBox message={error} onRetry={reload} />;
  if (!data) return null;
  const cards: [TKey, number, string?][] = [
    ["admin.statUsers", data.users],
    ["admin.statUsersWeek", data.usersWeek],
    ["admin.statItems", data.items],
    ["admin.statTrades", data.trades],
    ["admin.statTradesWeek", data.tradesWeek],
    ["admin.statFeedback", data.openFeedback, data.openFeedback ? "text-amber-600" : undefined],
    ["admin.statReports", data.openReports, data.openReports ? "text-red-600" : undefined],
    ["admin.statBlocked", data.blocked],
  ];
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
      {cards.map(([k, v, cls]) => (
        <div key={k} className="card p-4">
          <div className={`text-3xl font-extrabold ${cls ?? "text-stone-900"}`}>{v}</div>
          <div className="mt-1 text-sm text-stone-500">{t(k)}</div>
        </div>
      ))}
    </div>
  );
}

function FeedbackTab() {
  const { t } = useI18n();
  const [status, setStatus] = useState<"OPEN" | "RESOLVED">("OPEN");
  const { data, error, loading, reload } = useLoad(() => api.admin.feedback(status), [status]);
  return (
    <div>
      <div className="mb-4 flex gap-2">
        {(["OPEN", "RESOLVED"] as const).map((s) => (
          <button key={s} onClick={() => setStatus(s)} className={`rounded-full px-3.5 py-1.5 text-sm font-medium ${status === s ? "bg-stone-900 text-white" : "bg-white text-stone-600 ring-1 ring-stone-200"}`}>
            {t(s === "OPEN" ? "admin.open" : "admin.resolved")}
          </button>
        ))}
      </div>
      {loading && !data ? (
        <Spinner />
      ) : error ? (
        <ErrorBox message={error} onRetry={reload} />
      ) : !data?.length ? (
        <p className="py-12 text-center text-stone-500">{t("admin.feedbackEmpty")}</p>
      ) : (
        <div className="space-y-3">
          {data.map((f) => (
            <FeedbackCard key={f.id} f={f} reload={reload} />
          ))}
        </div>
      )}
    </div>
  );
}

const KIND_STYLE: Record<AdminFeedback["kind"], string> = {
  QUESTION: "bg-sky-100 text-sky-800",
  PROBLEM: "bg-red-100 text-red-700",
  IDEA: "bg-amber-100 text-amber-800",
};

function FeedbackCard({ f, reload }: { f: AdminFeedback; reload: () => void }) {
  const { t, lang } = useI18n();
  const { busy, run } = useAction(reload);
  const [text, setText] = useState("");
  const [note, setNote] = useState<string | null>(null);
  const contacts = [f.contact, f.user?.email, f.user?.phone, f.user?.telegramUsername ? `@${f.user.telegramUsername}` : null].filter(Boolean);
  return (
    <div className="card p-4">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className={`rounded-full px-2.5 py-0.5 font-medium ${KIND_STYLE[f.kind]}`}>{t(`feedback.kind.${f.kind}`)}</span>
        <span className="text-stone-400">{timeAgo(f.createdAt, lang)}</span>
      </div>
      <div className="mt-2 text-sm">
        <span className="text-stone-500">{t("admin.from")}: </span>
        {f.user ? (
          <Link href={`/users/${f.user.id}`} className="font-medium hover:underline">{f.user.name}</Link>
        ) : (
          <span className="font-medium">{t("admin.anonymous")}</span>
        )}
        {f.user?.telegramLinked && <span className="ml-1.5 text-xs text-[#229ED9]">Telegram ✓</span>}
      </div>
      {contacts.length > 0 && (
        <div className="mt-1 text-sm">
          <span className="text-stone-500">{t("admin.feedbackContact")}: </span>
          <span className="select-all font-medium">{contacts.join(" · ")}</span>
        </div>
      )}
      <p className="mt-3 whitespace-pre-line rounded-xl bg-stone-50 p-3 text-stone-800">{f.text}</p>
      {f.reply && (
        <div className="mt-3 rounded-xl bg-emerald-50 p-3 text-sm">
          <div className="text-xs font-semibold text-brand-dark">
            {t("admin.replied")}
            {f.repliedAt && ` · ${formatDate(f.repliedAt, lang)}`}
          </div>
          <p className="mt-1 whitespace-pre-line text-stone-800">{f.reply}</p>
        </div>
      )}
      {note && <p className="mt-3 text-sm font-medium">{note}</p>}
      {f.status === "OPEN" && (
        <div className="mt-3 space-y-2">
          <textarea rows={3} maxLength={3000} value={text} onChange={(e) => setText(e.target.value)} placeholder={t("admin.replyPlaceholder")} className="input" />
          <div className="flex flex-wrap gap-2">
            <button
              className="btn-primary !py-1.5 text-sm"
              disabled={busy || !text.trim()}
              onClick={() =>
                run(async () => {
                  const r = await api.admin.feedbackReply(f.id, text.trim());
                  const key = r.delivered === "telegram" ? "admin.deliveredTelegram" : r.delivered === "email" ? "admin.deliveredEmail" : "admin.deliveredNone";
                  alert(t(key));
                  setNote(t(key));
                })
              }
            >
              {t("admin.replySend")}
            </button>
            <button className="btn-ghost !py-1.5 text-sm" disabled={busy} onClick={() => run(() => api.admin.feedbackResolve(f.id))}>
              {t("admin.resolve")}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function ReportsTab() {
  const { t } = useI18n();
  const [status, setStatus] = useState<"OPEN" | "RESOLVED">("OPEN");
  const { data, error, loading, reload } = useLoad(() => api.admin.reports(status), [status]);
  return (
    <div>
      <div className="mb-4 flex gap-2">
        {(["OPEN", "RESOLVED"] as const).map((s) => (
          <button key={s} onClick={() => setStatus(s)} className={`rounded-full px-3.5 py-1.5 text-sm font-medium ${status === s ? "bg-stone-900 text-white" : "bg-white text-stone-600 ring-1 ring-stone-200"}`}>
            {t(s === "OPEN" ? "admin.open" : "admin.resolved")}
          </button>
        ))}
      </div>
      {loading && !data ? (
        <Spinner />
      ) : error ? (
        <ErrorBox message={error} onRetry={reload} />
      ) : !data?.length ? (
        <p className="py-12 text-center text-stone-500">{t("admin.noReports")}</p>
      ) : (
        <div className="space-y-3">
          {data.map((r) => (
            <ReportCard key={r.id} r={r} reload={reload} />
          ))}
        </div>
      )}
    </div>
  );
}

function ReportCard({ r, reload }: { r: AdminReport; reload: () => void }) {
  const { t, lang } = useI18n();
  const { busy, run } = useAction(reload);
  return (
    <div className="card p-4">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="rounded-full bg-red-100 px-2.5 py-0.5 font-medium text-red-700">{t(`report.reason.${r.reason}` as TKey)}</span>
        <span className="text-stone-400">{timeAgo(r.createdAt, lang)}</span>
      </div>
      <div className="mt-2 grid gap-1 text-sm sm:grid-cols-2">
        <div>
          <span className="text-stone-500">{t("admin.from")}: </span>
          {r.reporter ? (
            <Link href={`/users/${r.reporter.id}`} className="font-medium hover:underline">{r.reporter.name}</Link>
          ) : (
            <span className="font-medium text-indigo-700">{t("report.byAi")}</span>
          )}
        </div>
        <div>
          <span className="text-stone-500">{t("admin.against")}: </span>
          <Link href={`/users/${r.target.id}`} className="font-medium hover:underline">{r.target.name}</Link>
          {r.target.telegramUsername && <span className="text-stone-500"> @{r.target.telegramUsername}</span>}
          {r.target.isBlocked && <span className="ml-1.5 rounded bg-stone-800 px-1.5 py-0.5 text-xs text-white">{t("admin.blockedBadge")}</span>}
        </div>
      </div>
      {r.item && (
        <Link href={`/items/${r.item.id}`} className="mt-3 flex items-center gap-3 rounded-xl border border-stone-200 p-2 hover:bg-stone-50">
          {r.item.photo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={r.item.photo} alt="" className="h-12 w-12 shrink-0 rounded-lg object-cover" />
          ) : (
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-stone-100 text-stone-500"><Icon name="box" /></span>
          )}
          <span className="min-w-0 flex-1 truncate font-medium">{r.item.title}</span>
          <ItemBadge status={r.item.status} />
        </Link>
      )}
      {r.review && (
        <div className="mt-3 rounded-xl bg-stone-50 p-3 text-sm">
          <div className="mb-1 text-xs text-stone-500">{t("admin.reviewLabel")}</div>
          <Stars value={r.review.rating} size={14} />
          {r.review.text && <p className="mt-1 whitespace-pre-line text-stone-700">{r.review.text}</p>}
        </div>
      )}
      {!r.item && !r.review && <div className="mt-2 text-sm text-stone-500">{t("admin.userLabel")}</div>}
      {r.text && <p className="mt-3 whitespace-pre-line rounded-xl bg-amber-50 p-3 text-sm text-amber-900">{r.text}</p>}

      {r.status === "OPEN" && (
        <div className="mt-3 flex flex-wrap gap-2">
          {r.item?.status === "PENDING" && (
            <button className="btn-primary !py-1.5 text-sm" disabled={busy} onClick={() => run(() => api.admin.approveItem(r.item!.id))}>
              {t("admin.approveItem")}
            </button>
          )}
          {r.item && r.item.status !== "REMOVED" && (
            <button className="btn-danger !py-1.5 text-sm" disabled={busy} onClick={() => run(() => api.admin.removeItem(r.item!.id), t("admin.confirmRemove", { title: r.item!.title }))}>
              {t("admin.removeItem")}
            </button>
          )}
          {r.review && (
            <button className="btn-danger !py-1.5 text-sm" disabled={busy} onClick={() => run(() => api.admin.deleteReview(r.review!.id), t("admin.confirmDeleteReview"))}>
              {t("admin.deleteReview")}
            </button>
          )}
          {!r.target.isBlocked && (
            <button className="btn-danger !py-1.5 text-sm" disabled={busy} onClick={() => run(() => api.admin.block(r.target.id, true), t("admin.confirmBlock", { name: r.target.name }))}>
              {t("admin.block")}
            </button>
          )}
          <button className="btn-ghost !py-1.5 text-sm" disabled={busy} onClick={() => run(() => api.admin.resolve(r.id))}>
            {t("admin.resolve")}
          </button>
        </div>
      )}
      {r.status === "RESOLVED" && r.resolvedAt && <p className="mt-2 text-xs text-stone-400">✓ {formatDate(r.resolvedAt, lang)}</p>}
    </div>
  );
}

/** Ёзиш тугагач қидирамиз (ҳар ҳарфда сўров юбормаслик учун). */
function useDebounced(value: string, ms = 350) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setV(value), ms);
    return () => clearTimeout(id);
  }, [value, ms]);
  return v;
}

function UsersTab() {
  const { t } = useI18n();
  const [q, setQ] = useState("");
  const [onlyBlocked, setOnlyBlocked] = useState(false);
  const dq = useDebounced(q.trim());
  const { data, error, loading, reload } = useLoad(() => api.admin.users(dq, onlyBlocked), [dq, onlyBlocked]);
  return (
    <div>
      <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center">
        <input className="input sm:flex-1" type="search" placeholder={t("admin.search")} value={q} onChange={(e) => setQ(e.target.value)} />
        <label className="flex items-center gap-2 text-sm text-stone-600">
          <input type="checkbox" checked={onlyBlocked} onChange={(e) => setOnlyBlocked(e.target.checked)} className="accent-brand" />
          {t("admin.onlyBlocked")}
        </label>
      </div>
      {loading && !data ? (
        <Spinner />
      ) : error ? (
        <ErrorBox message={error} onRetry={reload} />
      ) : !data?.length ? (
        <p className="py-12 text-center text-stone-500">{t("admin.empty")}</p>
      ) : (
        <div className="card divide-y divide-stone-100">
          {data.map((u) => (
            <UserRow key={u.id} u={u} reload={reload} />
          ))}
        </div>
      )}
    </div>
  );
}

function UserRow({ u, reload }: { u: AdminUser; reload: () => void }) {
  const { t, lang } = useI18n();
  const { busy, run } = useAction(reload);
  return (
    <div className="flex flex-col gap-2 p-3.5 sm:flex-row sm:items-center">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <Link href={`/users/${u.id}`} className="font-medium hover:underline">{u.name}</Link>
          {u.telegramUsername && <span className="text-sm text-stone-500">@{u.telegramUsername}</span>}
          {u.isBlocked && <span className="rounded bg-stone-800 px-1.5 py-0.5 text-xs text-white">{t("admin.blockedBadge")}</span>}
        </div>
        <div className="mt-0.5 break-all text-xs text-stone-500">
          {[u.email, u.phone, t("admin.itemsCount", { n: u.itemsCount }), formatDate(u.createdAt, lang)].filter(Boolean).join(" · ")}
        </div>
      </div>
      {u.isBlocked ? (
        <button className="btn-ghost shrink-0 !py-1.5 text-sm" disabled={busy} onClick={() => run(() => api.admin.block(u.id, false))}>
          {t("admin.unblock")}
        </button>
      ) : (
        <button className="btn-danger shrink-0 !py-1.5 text-sm" disabled={busy} onClick={() => run(() => api.admin.block(u.id, true), t("admin.confirmBlock", { name: u.name }))}>
          {t("admin.block")}
        </button>
      )}
    </div>
  );
}

function ItemsTab() {
  const { t } = useI18n();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<"ALL" | "PENDING" | "REMOVED">("ALL");
  const dq = useDebounced(q.trim());
  const { data, error, loading, reload } = useLoad(() => api.admin.items(dq, status), [dq, status]);
  const { busy, run } = useAction(reload);
  return (
    <div>
      <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center">
        <input className="input sm:flex-1" type="search" placeholder={t("admin.searchItems")} value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="flex gap-2">
          {(["ALL", "PENDING", "REMOVED"] as const).map((s) => (
            <button key={s} onClick={() => setStatus(s)} className={`rounded-full px-3.5 py-1.5 text-sm font-medium ${status === s ? "bg-stone-900 text-white" : "bg-white text-stone-600 ring-1 ring-stone-200"}`}>
              {t(s === "ALL" ? "admin.filterAll" : s === "PENDING" ? "admin.filterPending" : "admin.filterRemoved")}
            </button>
          ))}
        </div>
      </div>
      {loading && !data ? (
        <Spinner />
      ) : error ? (
        <ErrorBox message={error} onRetry={reload} />
      ) : !data?.length ? (
        <p className="py-12 text-center text-stone-500">{t("admin.empty")}</p>
      ) : (
        <div className="card divide-y divide-stone-100">
          {data.map((i) => (
            <div key={i.id} className="flex items-center gap-3 p-3">
              <Link href={`/items/${i.id}`} className="shrink-0">
                <ItemPhoto item={i} small className="h-12 w-12 rounded-lg" />
              </Link>
              <div className="min-w-0 flex-1">
                <Link href={`/items/${i.id}`} className="block truncate font-medium hover:underline">{i.title}</Link>
                <Link href={`/users/${i.owner.id}`} className="text-xs text-stone-500 hover:underline">{i.owner.name}</Link>
              </div>
              <ItemBadge status={i.status} />
              {i.status === "PENDING" && (
                <button className="btn-primary shrink-0 !px-3 !py-1.5 text-sm" disabled={busy} onClick={() => run(() => api.admin.approveItem(i.id))}>
                  {t("admin.approveItem")}
                </button>
              )}
              {i.status === "REMOVED" ? (
                <button className="btn-ghost shrink-0 !px-3 !py-1.5 text-sm" disabled={busy} onClick={() => run(() => api.admin.restoreItem(i.id))}>
                  {t("admin.restoreItem")}
                </button>
              ) : (
                <button className="btn-danger shrink-0 !px-3 !py-1.5 text-sm" disabled={busy} onClick={() => run(() => api.admin.removeItem(i.id), t("admin.confirmRemove", { title: i.title }))}>
                  🛡
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function AdminPage() {
  return (
    <Suspense>
      <AdminInner />
    </Suspense>
  );
}
