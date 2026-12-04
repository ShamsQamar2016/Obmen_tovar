"use client";

import { describeCash, timeAgo, type Offer } from "@obmen/shared";
import Link from "next/link";
import { useState } from "react";
import { ItemPhoto } from "@/components/ItemCard";
import { Empty, ErrorBox, OfferBadge, Spinner } from "@/components/ui";
import { api } from "@/lib/api";
import { useLoad, useRequireAuth } from "@/lib/hooks";

function OfferRow({ o, incoming }: { o: Offer; incoming: boolean }) {
  const mine = incoming ? o.targetItem : o.offeredItem;
  const theirs = incoming ? o.offeredItem : o.targetItem;
  const other = incoming ? o.fromUser : o.toUser;
  const cash = describeCash(o.cashTopUp, o.fromUser.name, o.toUser.name);
  return (
    <Link href={`/offers/${o.id}`} className="card flex items-center gap-3 p-3 transition hover:shadow-md sm:gap-4 sm:p-4">
      <div className="flex shrink-0 items-center">
        <ItemPhoto item={mine} className="h-14 w-14 rounded-xl ring-2 ring-white sm:h-16 sm:w-16" />
        <span className="-mx-2 z-10 rounded-full bg-white px-1 text-brand shadow">⇄</span>
        <ItemPhoto item={theirs} className="h-14 w-14 rounded-xl ring-2 ring-white sm:h-16 sm:w-16" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="truncate font-medium">
          {mine.title} ⇄ {theirs.title}
        </div>
        <div className="truncate text-sm text-stone-500">
          {incoming ? "Кимдан" : "Кимга"}: {other.name} · {timeAgo(o.updatedAt)}
        </div>
        {cash && <div className="truncate text-xs text-stone-500">💰 {cash}</div>}
      </div>
      <OfferBadge status={o.status} />
    </Link>
  );
}

export default function OffersPage() {
  const { user } = useRequireAuth();
  const [box, setBox] = useState<"incoming" | "outgoing">("incoming");
  const { data, error, loading, reload } = useLoad(() => (user ? api.offers(box) : Promise.resolve([])), [user?.id, box]);

  if (!user) return <Spinner />;
  const open = (data ?? []).filter((o) => o.status === "PENDING" || o.status === "ACCEPTED");
  const closed = (data ?? []).filter((o) => !(o.status === "PENDING" || o.status === "ACCEPTED"));

  return (
    <>
      <h1 className="mb-5 text-2xl font-bold">Таклифлар</h1>
      <div className="mb-6 inline-flex rounded-xl bg-stone-200 p-1">
        {(["incoming", "outgoing"] as const).map((b) => (
          <button key={b} onClick={() => setBox(b)} className={`rounded-lg px-4 py-2 text-sm font-medium ${box === b ? "bg-white shadow" : "text-stone-600"}`}>
            {b === "incoming" ? "📥 Менга келган" : "📤 Мен юборган"}
          </button>
        ))}
      </div>
      {loading ? (
        <Spinner />
      ) : error ? (
        <ErrorBox message={error} onRetry={reload} />
      ) : !data?.length ? (
        <Empty
          title={box === "incoming" ? "Ҳозирча таклиф келмаган" : "Ҳали таклиф юбормагансиз"}
          text={box === "incoming" ? "Буюмларингизга таклиф келса, шу ерда ва Telegram'да кўрасиз." : "Ёққан буюмни топиб, ўз буюмингизни таклиф қилинг."}
          action={<Link href="/" className="btn-primary">Буюмларни кўриш</Link>}
        />
      ) : (
        <div className="space-y-6">
          {open.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-sm font-semibold uppercase tracking-wide text-stone-500">Фаол</h2>
              {open.map((o) => <OfferRow key={o.id} o={o} incoming={box === "incoming"} />)}
            </section>
          )}
          {closed.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-sm font-semibold uppercase tracking-wide text-stone-500">Тарих</h2>
              {closed.map((o) => <OfferRow key={o.id} o={o} incoming={box === "incoming"} />)}
            </section>
          )}
        </div>
      )}
    </>
  );
}
