"use client";

import { describeCash, groupOffers, offerShelf, timeAgo, type Offer, type OfferShelf } from "@obmen/shared";
import Link from "next/link";
import { useState } from "react";
import { ItemPhoto } from "@/components/ItemCard";
import { Empty, ErrorBox, OfferBadge, Spinner } from "@/components/ui";
import { api } from "@/lib/api";
import { useLoad, useRequireAuth } from "@/lib/hooks";
import { useI18n } from "@/lib/i18n";

function OfferRow({ o, incoming }: { o: Offer; incoming: boolean }) {
  const { t, lang } = useI18n();
  const mine = incoming ? o.targetItem : o.offeredItem;
  const theirs = incoming ? o.offeredItem : o.targetItem;
  const other = incoming ? o.fromUser : o.toUser;
  const cash = describeCash(o.cashTopUp, o.fromUser.name, o.toUser.name, lang);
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
          {incoming ? t("offers.from") : t("offers.to")}: {other.name} · {timeAgo(o.updatedAt, lang)}
        </div>
        {cash && <div className="truncate text-xs text-stone-500">💰 {cash}</div>}
        {/* Телефонда ҳолат ном остида: ном қисилиб қолмасин. */}
        <div className="mt-1 sm:hidden">
          <OfferBadge status={o.status} />
        </div>
      </div>
      <div className="hidden shrink-0 sm:block">
        <OfferBadge status={o.status} />
      </div>
    </Link>
  );
}

export default function OffersPage() {
  const { user } = useRequireAuth();
  const [box, setBox] = useState<"incoming" | "outgoing">("incoming");
  const [shelf, setShelf] = useState<OfferShelf>("active");
  const { t } = useI18n();
  // Иккала қути битта сўров билан: тепадаги тугмаларда фаол таклифлар сони кўринади.
  const { data, error, loading, reload } = useLoad(() => (user ? api.offers("all") : Promise.resolve([])), [user?.id]);

  if (!user) return <Spinner />;
  const all = data ?? [];
  const inBox = (b: "incoming" | "outgoing") => all.filter((o) => (b === "incoming" ? o.toUser.id : o.fromUser.id) === user.id);
  const list = inBox(box);
  const count = (b: "incoming" | "outgoing", sh: OfferShelf) => inBox(b).filter((o) => offerShelf(o) === sh).length;
  const groups = groupOffers(list, shelf);
  const tab = (on: boolean) => `rounded-lg px-4 py-2 text-sm font-medium ${on ? "bg-white shadow" : "text-stone-600"}`;

  return (
    <>
      <h1 className="mb-5 text-2xl font-bold">{t("nav.offers")}</h1>
      <div className="mb-4 inline-flex rounded-xl bg-stone-200 p-1">
        {(["incoming", "outgoing"] as const).map((b) => {
          const n = count(b, "active");
          return (
            <button key={b} onClick={() => setBox(b)} className={tab(box === b)}>
              {b === "incoming" ? t("offers.incoming") : t("offers.outgoing")}
              {n > 0 && <span className="ml-2 rounded-full bg-brand px-2 py-0.5 text-xs font-bold text-white">{n}</span>}
            </button>
          );
        })}
      </div>
      {loading ? (
        <Spinner />
      ) : error ? (
        <ErrorBox message={error} onRetry={reload} />
      ) : !list.length ? (
        <Empty
          title={box === "incoming" ? t("offers.emptyIn") : t("offers.emptyOut")}
          text={box === "incoming" ? t("offers.emptyInText") : t("offers.emptyOutText")}
          action={<Link href="/" className="btn-primary">{t("offers.browse")}</Link>}
        />
      ) : (
        <>
          <div className="mb-5 flex gap-2 border-b border-stone-200">
            {(["active", "archive"] as const).map((sh) => (
              <button
                key={sh}
                onClick={() => setShelf(sh)}
                className={`-mb-px border-b-2 px-3 pb-2 text-sm font-semibold ${shelf === sh ? "border-brand text-stone-900" : "border-transparent text-stone-500 hover:text-stone-700"}`}
              >
                {sh === "active" ? t("offers.active") : t("offers.archive")} ({count(box, sh)})
              </button>
            ))}
          </div>
          {groups.length === 0 ? (
            <p className="py-10 text-center text-stone-500">{shelf === "active" ? t("offers.emptyActive") : t("offers.emptyArchive")}</p>
          ) : (
            <div className="space-y-6">
              {groups.map((g) => (
                <section key={g.key} className="space-y-3">
                  <h2 className="text-sm font-semibold text-stone-500">
                    {t(g.key)} · {g.offers.length}
                  </h2>
                  {g.offers.map((o) => <OfferRow key={o.id} o={o} incoming={box === "incoming"} />)}
                </section>
              ))}
            </div>
          )}
        </>
      )}
    </>
  );
}
