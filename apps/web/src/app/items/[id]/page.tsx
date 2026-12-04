"use client";

import { categoryLabel, formatDate, timeAgo, type Item, type Offer } from "@obmen/shared";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ItemPhoto } from "@/components/ItemCard";
import { Avatar, ErrorBox, ItemBadge, OfferBadge, Spinner } from "@/components/ui";
import { api, type ItemDetail, type ItemHistoryEntry } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useLoad } from "@/lib/hooks";

function Gallery({ item }: { item: Item }) {
  const [active, setActive] = useState(0);
  if (!item.photos.length) return <ItemPhoto item={item} className="aspect-square w-full rounded-2xl" />;
  return (
    <div>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={item.photos[active]} alt={item.title} className="aspect-square w-full rounded-2xl bg-stone-100 object-contain" />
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
  const mine = useLoad(() => api.myItems(), []);
  const [selected, setSelected] = useState<string | null>(null);
  const [cash, setCash] = useState("");
  const [cashDir, setCashDir] = useState<"me" | "them">("me");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const available = (mine.data ?? []).filter((i) => i.status === "ACTIVE" || i.status === "HIDDEN");

  async function submit() {
    if (!selected) return setError("Алмашиш учун буюмингизни танланг");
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
      setError(e instanceof Error ? e.message : "Юборилмади");
      setSending(false);
    }
  }

  if (mine.loading) return <Spinner />;
  if (!available.length) {
    return (
      <div className="rounded-xl bg-stone-50 p-4 text-center">
        <p className="text-stone-600">Таклиф бериш учун аввал ўз буюмингизни жойланг.</p>
        <Link href="/items/new" className="btn-primary mt-3">＋ Буюм қўшиш</Link>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <span className="label">Қайси буюмингизни таклиф қиласиз?</span>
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
              {i.status === "HIDDEN" && <span className="text-xs text-stone-400">яширин</span>}
            </button>
          ))}
        </div>
      </div>
      <div>
        <span className="label">Устига пул (ихтиёрий)</span>
        <div className="flex gap-2">
          <select className="input !w-auto" value={cashDir} onChange={(e) => setCashDir(e.target.value as "me" | "them")}>
            <option value="me">Мен қўшаман</option>
            <option value="them">Сиз қўшасиз</option>
          </select>
          <input className="input" inputMode="numeric" placeholder="0 сўм" value={cash} onChange={(e) => setCash(e.target.value.replace(/[^\d\s]/g, ""))} />
        </div>
      </div>
      <div>
        <label className="label" htmlFor="msg">Хабар</label>
        <textarea id="msg" className="input min-h-20" maxLength={1000} placeholder="Салом! Алмашишга тайёрман..." value={message} onChange={(e) => setMessage(e.target.value)} />
      </div>
      {error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      <button className="btn-primary w-full" onClick={submit} disabled={sending || !selected}>
        {sending ? "Юборилмоқда..." : "🔄 Таклиф юбориш"}
      </button>
    </div>
  );
}

function OwnerPanel({ item, onChange }: { item: ItemDetail; onChange: () => void }) {
  const router = useRouter();
  const offers = useLoad(() => api.offers("incoming", item.id), [item.id]);
  const [busy, setBusy] = useState(false);

  async function setStatus(status: "ACTIVE" | "HIDDEN") {
    setBusy(true);
    try {
      await api.updateItem(item.id, { status });
      onChange();
    } catch (e) {
      alert(e instanceof Error ? e.message : "Хатолик");
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!confirm("Буюмни ўчирмоқчимисиз? Унга келган таклифлар ёпилади.")) return;
    try {
      await api.deleteItem(item.id);
      router.push("/my");
    } catch (e) {
      alert(e instanceof Error ? e.message : "Хатолик");
    }
  }

  const pending = (offers.data ?? []).filter((o: Offer) => o.status === "PENDING" || o.status === "ACCEPTED");

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <span className="text-sm text-stone-500">Ҳолати:</span>
        <ItemBadge status={item.status} />
      </div>
      {item.status === "HIDDEN" && (
        <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800">
          Бу буюм ҳозир бошқаларга кўринмайди. Алмашувда олган бўлсангиз — «Алмашувга қўйиш»ни босиб, занжирни давом эттиринг!
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        {item.status !== "RESERVED" && <Link href={`/items/${item.id}/edit`} className="btn-ghost">✏️ Таҳрирлаш</Link>}
        {item.status === "HIDDEN" && <button className="btn-primary" disabled={busy} onClick={() => setStatus("ACTIVE")}>🔄 Алмашувга қўйиш</button>}
        {item.status === "ACTIVE" && <button className="btn-ghost" disabled={busy} onClick={() => setStatus("HIDDEN")}>🙈 Яшириш</button>}
        {item.status !== "RESERVED" && <button className="btn-danger" onClick={remove}>🗑 Ўчириш</button>}
      </div>
      <div>
        <h3 className="mb-2 font-semibold">Келган таклифлар</h3>
        {offers.loading ? (
          <Spinner />
        ) : pending.length ? (
          <div className="space-y-2">
            {pending.map((o) => (
              <Link key={o.id} href={`/offers/${o.id}`} className="flex items-center gap-3 rounded-xl border border-stone-200 p-2 hover:bg-stone-50">
                <ItemPhoto item={o.offeredItem} className="h-12 w-12 shrink-0 rounded-lg" />
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium">{o.offeredItem.title}</div>
                  <div className="text-xs text-stone-500">{o.fromUser.name} · {timeAgo(o.createdAt)}</div>
                </div>
                <OfferBadge status={o.status} />
              </Link>
            ))}
          </div>
        ) : (
          <p className="text-sm text-stone-500">Ҳозирча таклиф йўқ.</p>
        )}
      </div>
    </div>
  );
}

function History({ id }: { id: string }) {
  const [rows, setRows] = useState<ItemHistoryEntry[] | null>(null);
  useEffect(() => {
    api.itemHistory(id).then(setRows).catch(() => setRows([]));
  }, [id]);
  if (!rows?.length) return null;
  return (
    <section className="card mt-6 p-5">
      <h2 className="mb-3 text-lg font-semibold">🧭 Бу буюмнинг саёҳати</h2>
      <ol className="space-y-3">
        {rows.map((r) => (
          <li key={r.tradeId} className="flex flex-wrap items-center gap-2 text-sm">
            <span className="text-stone-400">{formatDate(r.date)}</span>
            <Link href={`/users/${r.from.id}`} className="font-medium hover:underline">{r.from.name}</Link>
            <span>→</span>
            <Link href={`/users/${r.to.id}`} className="font-medium hover:underline">{r.to.name}</Link>
            <span className="text-stone-500">
              (эвазига <Link href={`/items/${r.exchangedFor.id}`} className="underline">{r.exchangedFor.title}</Link>)
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}

export default function ItemPage() {
  const { id } = useParams<{ id: string }>();
  const { user, loading: authLoading } = useAuth();
  const { data: item, error, loading, reload } = useLoad(() => api.item(id), [id, user?.id]);

  if (loading && !item) return <Spinner />;
  if (error) return <ErrorBox message={error} onRetry={reload} />;
  if (!item) return null;

  const isOwner = user?.id === item.owner.id;

  return (
    <>
      <div className="grid gap-6 lg:grid-cols-[1.1fr_1fr]">
        <Gallery item={item} />
        <div className="space-y-5">
          <div>
            <div className="text-sm text-stone-500">{categoryLabel(item.category)} · 📍 {item.city}</div>
            <h1 className="mt-1 text-2xl font-bold sm:text-3xl">{item.title}</h1>
            <div className="mt-1 text-sm text-stone-400">
              {timeAgo(item.createdAt)} · 👁 {item.views}
              {item.offersCount > 0 && ` · ${item.offersCount} та таклиф`}
            </div>
          </div>

          {item.wants && (
            <div className="rounded-xl bg-brand/5 p-4">
              <div className="text-xs font-semibold uppercase tracking-wide text-brand">Нимага алмашади</div>
              <div className="mt-1 font-medium">{item.wants}</div>
            </div>
          )}

          {item.description && <p className="whitespace-pre-line text-stone-700">{item.description}</p>}

          <Link href={`/users/${item.owner.id}`} className="card flex items-center gap-3 p-3 hover:bg-stone-50">
            <Avatar name={item.owner.name} url={item.owner.avatarUrl} />
            <div>
              <div className="font-medium">{item.owner.name}</div>
              <div className="text-xs text-stone-500">Платформада {formatDate(item.owner.createdAt)} дан бери</div>
            </div>
          </Link>

          <div className="card p-5">
            {isOwner ? (
              <OwnerPanel item={item} onChange={reload} />
            ) : item.status !== "ACTIVE" ? (
              <p className="text-center text-stone-600">Бу буюм ҳозир алмашувда эмас.</p>
            ) : user ? (
              <>
                <h2 className="mb-4 text-lg font-semibold">Алмашишни таклиф қилинг</h2>
                <OfferForm target={item} />
              </>
            ) : !authLoading ? (
              <div className="text-center">
                <p className="mb-3 text-stone-600">Таклиф бериш учун тизимга киринг.</p>
                <Link href={`/login?next=/items/${item.id}`} className="btn-primary">✈️ Telegram орқали кириш</Link>
              </div>
            ) : null}
          </div>
        </div>
      </div>
      {item.tradesCount > 0 && <History id={item.id} />}
    </>
  );
}

