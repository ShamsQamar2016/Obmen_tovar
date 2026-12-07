"use client";

import { categoryLabel, formatDate, regionLabel, timeAgo, type Item, type Offer } from "@obmen/shared";
import Link from "next/link";
import { landingHref } from "@/lib/links";
import { SafetyTips } from "@/components/SafetyTips";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { FreeBadge, ItemPhoto } from "@/components/ItemCard";
import { ReportButton } from "@/components/ReportButton";
import { Avatar, DealOverlay, ErrorBox, ItemBadge, NotFoundView, OfferBadge, Spinner } from "@/components/ui";
import { api, type ItemDetail, type ItemHistoryEntry } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { HeartButton } from "@/lib/favorites";
import { useLoad } from "@/lib/hooks";
import { useI18n } from "@/lib/i18n";

function Gallery({ item, overlay }: { item: Item; overlay?: React.ReactNode }) {
  const [active, setActive] = useState(0);
  if (!item.photos.length) {
    return (
      <div className="relative">
        <ItemPhoto item={item} className="aspect-square w-full rounded-2xl" />
        {overlay}
      </div>
    );
  }
  return (
    <div>
      <div className="relative">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={item.photos[active]} alt={item.title} className="aspect-square w-full rounded-2xl bg-stone-100 object-contain" />
        {overlay}
      </div>
      {item.photos.length > 1 && (
        <div className="mt-3 flex gap-2 overflow-x-auto">
          {item.photos.map((p, i) => (
            <button key={p} onClick={() => setActive(i)} className={`h-16 w-16 shrink-0 overflow-hidden rounded-lg ring-2 ${i === active ? "ring-brand" : "ring-transparent"}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p} alt="" className="h-full w-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function OfferForm({ target }: { target: ItemDetail }) {
  const router = useRouter();
  const { t } = useI18n();
  const mine = useLoad(() => api.myItems(), []);
  const [selected, setSelected] = useState<string | null>(null);
  const [cash, setCash] = useState("");
  const [cashDir, setCashDir] = useState<"me" | "them">("me");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const available = (mine.data ?? []).filter((i) => i.status === "ACTIVE" || i.status === "HIDDEN");

  async function submit() {
    if (!selected) return setError(t("offerForm.chooseItemError"));
    setSending(true);
    setError(null);
    try {
      const amount = Number(cash.replace(/\s/g, "")) || 0;
      const offer = await api.createOffer({
        targetItemId: target.id,
        offeredItemId: selected,
        cashTopUp: cashDir === "me" ? amount : -amount,
        message: message.trim() || null,
      });
      router.push(`/offers/${offer.id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : t("offerForm.sendFailed"));
      setSending(false);
    }
  }

  if (mine.loading) return <Spinner />;
  if (!available.length) {
    return (
      <div className="rounded-xl bg-stone-50 p-4 text-center">
        <p className="text-stone-600">{t("offerForm.needItem")}</p>
        <Link href="/items/new" className="btn-primary mt-3">＋ {t("nav.addItem")}</Link>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <span className="label">{t("offerForm.chooseItem")}</span>
        <div className="grid max-h-72 gap-2 overflow-y-auto pr-1">
          {available.map((i) => (
            <button
              key={i.id}
              type="button"
              onClick={() => setSelected(i.id)}
              className={`flex items-center gap-3 rounded-xl border p-2 text-left transition ${selected === i.id ? "border-brand bg-brand/5 ring-2 ring-brand/20" : "border-stone-200 hover:bg-stone-50"}`}
            >
              <ItemPhoto item={i} className="h-12 w-12 shrink-0 rounded-lg" />
              <span className="min-w-0 flex-1 truncate font-medium">{i.title}</span>
              {i.status === "HIDDEN" && <span className="text-xs text-stone-400">{t("offerForm.hidden")}</span>}
            </button>
          ))}
        </div>
      </div>
      <div>
        <span className="label">{t("offerForm.cash")}</span>
        <div className="flex gap-2">
          <select className="input !w-auto" value={cashDir} onChange={(e) => setCashDir(e.target.value as "me" | "them")}>
            <option value="me">{t("offerForm.iAdd")}</option>
            <option value="them">{t("offerForm.youAdd")}</option>
          </select>
          <input className="input" inputMode="numeric" placeholder={`0 ${t("money.currency")}`} value={cash} onChange={(e) => setCash(e.target.value.replace(/[^\d\s]/g, ""))} />
        </div>
      </div>
      <div>
        <label className="label" htmlFor="msg">{t("offerForm.message")}</label>
        <textarea id="msg" className="input min-h-20" maxLength={1000} placeholder={t("offerForm.messagePlaceholder")} value={message} onChange={(e) => setMessage(e.target.value)} />
      </div>
      <SafetyTips compact />
      {error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      <button className="btn-primary w-full" onClick={submit} disabled={sending || !selected}>
        {sending ? t("offerForm.sending") : t("offerForm.send")}
      </button>
    </div>
  );
}

/** Текин буюмни сўраш: эвазига буюм танланмайди, фақат ихтиёрий хабар. */
function FreeRequestForm({ target }: { target: ItemDetail }) {
  const router = useRouter();
  const { t } = useI18n();
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    setSending(true);
    setError(null);
    try {
      const offer = await api.createOffer({ targetItemId: target.id, offeredItemId: null, cashTopUp: 0, message: message.trim() || null });
      router.push(`/offers/${offer.id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : t("offerForm.sendFailed"));
      setSending(false);
    }
  }

  return (
    <div className="space-y-4">
      <p className="text-stone-600">{t("free.note")}</p>
      <textarea className="input min-h-20" maxLength={1000} placeholder={t("free.messagePlaceholder")} value={message} onChange={(e) => setMessage(e.target.value)} />
      <SafetyTips compact />
      {error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      <button className="btn-primary w-full !bg-rose-500 hover:!bg-rose-600" onClick={submit} disabled={sending}>
        {sending ? t("offerForm.sending") : t("free.want")}
      </button>
    </div>
  );
}

function OwnerPanel({ item, onChange }: { item: ItemDetail; onChange: () => void }) {
  const router = useRouter();
  const { t, lang } = useI18n();
  const offers = useLoad(() => api.offers("incoming", item.id), [item.id]);
  const [busy, setBusy] = useState(false);

  async function setStatus(status: "ACTIVE" | "HIDDEN") {
    setBusy(true);
    try {
      await api.updateItem(item.id, { status });
      onChange();
    } catch (e) {
      alert(e instanceof Error ? e.message : t("common.error"));
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!confirm(t("owner.deleteConfirm"))) return;
    try {
      await api.deleteItem(item.id);
      router.push("/my");
    } catch (e) {
      alert(e instanceof Error ? e.message : t("common.error"));
    }
  }

  const pending = (offers.data ?? []).filter((o: Offer) => o.status === "PENDING" || o.status === "ACCEPTED");

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <span className="text-sm text-stone-500">{t("owner.status")}</span>
        <ItemBadge status={item.status} />
      </div>
      {item.status === "HIDDEN" && (
        <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800">
          {t("owner.hiddenNote")}
        </p>
      )}
      {item.status === "REMOVED" && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{t("item.removedBanner")}</p>}
      {item.status === "PENDING" && <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800">{t("owner.pendingNote")}</p>}
      {!item.free && (item.status === "ACTIVE" || item.status === "HIDDEN") && (
        <Link href={`/items/${item.id}/swap`} className="btn-primary w-full justify-center py-3 text-base">
          🔁 {t("owner.swap")}
        </Link>
      )}
      <div className="flex flex-wrap gap-2">
        {item.status !== "RESERVED" && item.status !== "REMOVED" && <Link href={`/items/${item.id}/edit`} className="btn-ghost">{t("owner.edit")}</Link>}
        {item.status === "HIDDEN" && <button className="btn-primary" disabled={busy} onClick={() => setStatus("ACTIVE")}>{t("owner.relist")}</button>}
        {item.status === "ACTIVE" && <button className="btn-ghost" disabled={busy} onClick={() => setStatus("HIDDEN")}>{t("owner.hide")}</button>}
        {item.status !== "RESERVED" && <button className="btn-danger" onClick={remove}>{t("owner.delete")}</button>}
      </div>
      <div>
        <h3 className="mb-2 font-semibold">{t(item.free ? "free.requests" : "owner.incoming")}</h3>
        {offers.loading ? (
          <Spinner />
        ) : pending.length ? (
          <div className="space-y-2">
            {pending.map((o) => (
              <Link key={o.id} href={`/offers/${o.id}`} className="flex items-center gap-3 rounded-xl border border-stone-200 p-2 hover:bg-stone-50">
                {o.offeredItem ? (
                  <ItemPhoto item={o.offeredItem} className="h-12 w-12 shrink-0 rounded-lg" />
                ) : (
                  <Avatar name={o.fromUser.name} url={o.fromUser.avatarUrl} size={48} />
                )}
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium">{o.offeredItem ? o.offeredItem.title : o.fromUser.name}</div>
                  <div className="text-xs text-stone-500">{o.offeredItem ? o.fromUser.name : t("free.request")} · {timeAgo(o.createdAt, lang)}</div>
                </div>
                <OfferBadge status={o.status} />
              </Link>
            ))}
          </div>
        ) : (
          <p className="text-sm text-stone-500">{t("owner.noOffers")}</p>
        )}
      </div>
    </div>
  );
}

function History({ id }: { id: string }) {
  const { t, lang } = useI18n();
  const [rows, setRows] = useState<ItemHistoryEntry[] | null>(null);
  useEffect(() => {
    api.itemHistory(id).then(setRows).catch(() => setRows([]));
  }, [id]);
  if (!rows?.length) return null;
  return (
    <section className="card mt-6 p-5">
      <h2 className="mb-3 text-lg font-semibold">{t("item.history")}</h2>
      <ol className="space-y-3">
        {rows.map((r) => (
          <li key={r.tradeId} className="flex flex-wrap items-center gap-2 text-sm">
            <span className="text-stone-400">{formatDate(r.date, lang)}</span>
            <Link href={`/users/${r.from.id}`} className="font-medium hover:underline">{r.from.name}</Link>
            <span>→</span>
            <Link href={`/users/${r.to.id}`} className="font-medium hover:underline">{r.to.name}</Link>
            <span className="text-stone-500">
              {r.exchangedFor ? (
                <>
                  ({t("item.exchangedFor")} <Link href={`/items/${r.exchangedFor.id}`} className="underline">{r.exchangedFor.title}</Link>)
                </>
              ) : (
                <>({t("free.givenAway")} 🎁)</>
              )}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** `initial` — сайт серверида олдиндан олинган эълон (Google, AI ва Telegram ҳавола кўриниши учун HTML'да тайёр). */
export function ItemView({ id, initial }: { id: string; initial: ItemDetail | null }) {
  const { user, loading: authLoading } = useAuth();
  const { t, lang } = useI18n();
  const { data: item, error, notFound, loading, reload } = useLoad(() => api.item(id), [id, user?.id], initial);
  // Эълон энди қўйилган бўлса (?created=1): бир марта табрик хабари; манзилдан параметрни олиб ташлаймиз.
  const [justCreated, setJustCreated] = useState(false);
  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.get("created") !== "1") return;
    setJustCreated(true);
    url.searchParams.delete("created");
    window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
  }, []);

  if (loading && !item) return <Spinner />;
  if (notFound && !item) return <NotFoundView title={t("notFound.itemTitle")} text={t("notFound.itemText")} />;
  if (error && !item) return <ErrorBox message={error} onRetry={reload} />;
  if (!item) return null;

  const isOwner = user?.id === item.owner.id;

  return (
    <>
      {isOwner && justCreated && (
        <div className="mb-5 flex items-start gap-3 rounded-2xl border border-green-300 bg-green-100 p-4 text-green-800" role="status">
          <span className="text-xl">{item.status === "PENDING" ? "⏳" : "✅"}</span>
          <div className="flex-1">
            <p className="font-semibold">{t(item.status === "PENDING" ? "item.createdPending" : "item.createdOk")}</p>
            <Link href="/my" className="btn-primary mt-3 inline-flex px-4 py-2 text-sm">{t("user.toMyItems")}</Link>
          </div>
          <button type="button" onClick={() => setJustCreated(false)} className="px-1 text-lg leading-none text-green-800" aria-label="✕">✕</button>
        </div>
      )}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <Gallery item={item} overlay={isOwner && item.status === "RESERVED" && item.deal ? <DealOverlay deal={item.deal} /> : null} />
        <div className="space-y-5">
          <div>
            {item.free && <FreeBadge label={t("free.badge")} className="mb-2 inline-block text-sm" />}
            <div className="text-sm text-stone-500">
              <Link href={landingHref(item.category, "")} className="hover:text-stone-800 hover:underline">{categoryLabel(item.category, lang)}</Link>
              {" · "}
              <Link href={landingHref(item.category, item.city)} className="hover:text-stone-800 hover:underline">📍 {regionLabel(item.city, lang)}</Link>
            </div>
            <div className="mt-1 flex items-start gap-3">
              <h1 className="min-w-0 flex-1 text-2xl font-bold sm:text-3xl">{item.title}</h1>
              {!isOwner && item.status === "ACTIVE" && <HeartButton itemId={item.id} variant="plain" className="shrink-0" />}
              {isOwner && item.status === "ACTIVE" && (
                <span title={t("item.listedMark")} aria-label={t("item.listedMark")} className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-green-600 text-lg font-extrabold text-white">✓</span>
              )}
            </div>
            <div className="mt-1 text-sm text-stone-400">
              {timeAgo(item.createdAt, lang)} · 👁 {item.views}
              {item.offersCount > 0 && ` · ${t("item.offersCount", { n: item.offersCount })}`}
            </div>
          </div>


          {item.description && <p className="whitespace-pre-line text-stone-700">{item.description}</p>}

          <Link href={`/users/${item.owner.id}`} className="card flex items-center gap-3 p-3 hover:bg-stone-50">
            <Avatar name={item.owner.name} url={item.owner.avatarUrl} />
            <div>
              <div className="font-medium">{item.owner.name}</div>
              <div className="text-xs text-stone-500">{t("item.memberSince", { date: formatDate(item.owner.createdAt, lang) })}</div>
            </div>
          </Link>
          {!isOwner && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <ReportButton target={{ itemId: item.id }} ownerId={item.owner.id} />
              {user?.isAdmin && <AdminItemActions id={item.id} title={item.title} status={item.status} onDone={reload} />}
            </div>
          )}

          <div className="card p-5">
            {isOwner ? (
              <OwnerPanel item={item} onChange={reload} />
            ) : item.status !== "ACTIVE" ? (
              <p className="text-center text-stone-600">{t("item.notAvailable")}</p>
            ) : user ? (
              <>
                <h2 className="mb-4 text-lg font-semibold">{t(item.free ? "free.title" : "item.offerTitle")}</h2>
                {item.free ? <FreeRequestForm target={item} /> : <OfferForm target={item} />}
              </>
            ) : !authLoading ? (
              <div className="text-center">
                <p className="mb-3 text-stone-600">{t(item.free ? "free.loginToWant" : "item.loginToOffer")}</p>
                <Link href={`/login?next=/items/${item.id}`} className="btn-primary">{t("login.telegram")}</Link>
              </div>
            ) : null}
          </div>
        </div>
      </div>
      {item.tradesCount > 0 && <History id={item.id} />}
    </>
  );
}

/** Админ учун: эълонни олиб ташлаш ёки қайтариш. */
function AdminItemActions({ id, title, status, onDone }: { id: string; title: string; status: Item["status"]; onDone: () => void }) {
  const { t } = useI18n();
  const [busy, setBusy] = useState(false);
  async function run(fn: () => Promise<unknown>, confirmText?: string) {
    if (confirmText && !confirm(confirmText)) return;
    setBusy(true);
    try {
      await fn();
      onDone();
    } catch (e) {
      alert(e instanceof Error ? e.message : t("common.error"));
    } finally {
      setBusy(false);
    }
  }
  return status === "REMOVED" ? (
    <button className="btn-ghost !py-1.5 text-sm" disabled={busy} onClick={() => run(() => api.admin.restoreItem(id))}>
      🛡 {t("admin.restoreItem")}
    </button>
  ) : (
    <button className="btn-danger !py-1.5 text-sm" disabled={busy} onClick={() => run(() => api.admin.removeItem(id), t("admin.confirmRemove", { title }))}>
      🛡 {t("admin.removeItem")}
    </button>
  );
}
