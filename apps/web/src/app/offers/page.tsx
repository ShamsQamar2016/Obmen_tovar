"use client";

import { Icon } from "@/components/Icon";
import { describeCash, groupOffers, itemText, offerShelf, timeAgo, type Item, type Offer, type OfferShelf, isPricedKind } from "@obmen/shared";
import Link from "next/link";
import { useState } from "react";
import { ItemPhoto } from "@/components/ItemCard";
import { Empty, ErrorBox, OfferBadge, Spinner } from "@/components/ui";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useLoad, useRequireAuth } from "@/lib/hooks";
import { useI18n } from "@/lib/i18n";

type Action = "accept" | "reject" | "cancel" | "confirm";

/** Келишилган алмашувда ким тасдиқлагани: «шерикни кутяпмиз» ёки «навбат сизда». */
function confirmProgress(o: Offer, incoming: boolean, t: ReturnType<typeof useI18n>["t"]): string | null {
  if (o.status !== "ACCEPTED") return null;
  const mine = incoming ? o.toConfirmed : o.fromConfirmed;
  const theirs = incoming ? o.fromConfirmed : o.toConfirmed;
  const name = (incoming ? o.fromUser : o.toUser).name;
  if (mine && !theirs) return t("offers.waitPartner", { name });
  if (theirs && !mine) return t("offers.yourTurn", { name });
  return null;
}

/**
 * Рўйхатнинг ўзидан тез жавоб: ✓ / ✕. Ҳар бири олдин тасдиқ сўрайди.
 * Келган таклиф: қабул / рад. Юборилган таклиф: қайтариб олиш.
 * Келишилган алмашув: «алмашув бўлди» / бекор қилиш.
 */
function QuickActions({ o, incoming, onDone }: { o: Offer; incoming: boolean; onDone: () => void }) {
  const { t } = useI18n();
  const { user } = useAuth();
  const titleOf = (i: Item) => itemText(i, user?.id).title;
  const [busy, setBusy] = useState(false);
  const myConfirmed = incoming ? o.toConfirmed : o.fromConfirmed;

  async function run(question: string, action: Action) {
    if (!confirm(question)) return;
    setBusy(true);
    try {
      await api.offerAction(o.id, action);
    } catch (e) {
      alert(e instanceof Error ? e.message : t("common.error"));
    } finally {
      setBusy(false);
      onDone();
    }
  }

  let yes: { label: string; go: () => void } | null = null;
  let no: { label: string; go: () => void } | null = null;
  const free = !o.offeredItem;
  // Сотув ва ижара бўйича ёзишмада «қабул қилиш» йўқ: фақат ёпиш.
  const chat = free && isPricedKind(o.targetItem.kind);
  if (chat) {
    if (o.status === "PENDING") no = { label: t("sale.close"), go: () => run(t("sale.closeConfirm"), incoming ? "reject" : "cancel") };
  } else if (o.status === "PENDING" && incoming) {
    const label = free ? t("free.give") : t("offer.accept");
    yes = { label, go: () => run(`${label}?\n\n${t(free ? "free.acceptNote" : "offer.acceptNote")}`, "accept") };
    no = { label: t("offer.reject"), go: () => run(t("offer.rejectConfirm"), "reject") };
  } else if (o.status === "PENDING") {
    no = free
      ? { label: t("free.withdraw"), go: () => run(t("free.withdrawConfirm"), "cancel") }
      : { label: t("offer.withdraw"), go: () => run(t("offer.withdrawConfirm"), "cancel") };
  } else if (o.status === "ACCEPTED") {
    if (!myConfirmed && !o.offeredItem) {
      const title = titleOf(o.targetItem);
      yes = { label: t("free.done"), go: () => run(t(incoming ? "free.doneConfirmGave" : "free.doneConfirmGot", { title }), "confirm") };
    } else if (!myConfirmed && o.offeredItem) {
      const give = titleOf(incoming ? o.targetItem : o.offeredItem);
      const get = titleOf(incoming ? o.offeredItem : o.targetItem);
      yes = { label: t("offer.done"), go: () => run(t("offer.doneConfirm", { give, get }), "confirm") };
    }
    no = { label: t("offer.cancel"), go: () => run(t("offer.cancelConfirm"), "cancel") };
  }
  if (!yes && !no) return null;
  const base = "flex h-10 w-10 items-center justify-center rounded-full text-lg font-black transition disabled:opacity-40";
  return (
    <div className="flex shrink-0 flex-col gap-2 sm:flex-row">
      {yes && (
        <button type="button" onClick={yes.go} disabled={busy} title={yes.label} aria-label={yes.label}
          className={`${base} bg-brand text-white hover:brightness-110`}>✓</button>
      )}
      {no && (
        <button type="button" onClick={no.go} disabled={busy} title={no.label} aria-label={no.label}
          className={`${base} border-2 border-red-600 bg-white text-red-600 hover:bg-red-50`}>✕</button>
      )}
    </div>
  );
}

function OfferRow({ o, incoming, select, onChanged }: { o: Offer; incoming: boolean; select?: { checked: boolean; toggle: () => void }; onChanged: () => void }) {
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const titleOf = (i: Item) => itemText(i, user?.id).title;
  const mine = incoming ? o.targetItem : o.offeredItem;
  const theirs = incoming ? o.offeredItem : o.targetItem;
  const other = incoming ? o.fromUser : o.toUser;
  const cash = describeCash(o.cashTopUp, o.fromUser.name, o.toUser.name, lang);
  // Текин буюмга сўровда бир томонда буюм йўқ: ўрнида 🎁.
  const chatKind = !o.offeredItem && isPricedKind(o.targetItem.kind) ? o.targetItem.kind : null;
  const label =
    mine && theirs
      ? `${titleOf(mine)} ⇄ ${titleOf(theirs)}`
      : `${titleOf(o.targetItem)} · ${t(chatKind ? (chatKind === "rent" ? "rent.request" : "sale.request") : "free.request")}`;
  const photo = (i: Item | null) =>
    i ? (
      <ItemPhoto item={i} small className="h-14 w-14 rounded-xl ring-2 ring-white sm:h-16 sm:w-16" />
    ) : (
      <span className={`flex h-14 w-14 items-center justify-center rounded-xl text-2xl ring-2 ring-white sm:h-16 sm:w-16 ${chatKind ? "bg-amber-100" : "bg-rose-100"}`}>
        <Icon name={chatKind ? "mail" : "gift"} />
      </span>
    );
  const body = (
    <>
      {select && (
        <input type="checkbox" checked={select.checked} onChange={select.toggle} onClick={(e) => e.stopPropagation()} className="h-5 w-5 shrink-0 accent-brand" aria-label={label} />
      )}
      <div className="flex shrink-0 items-center">
        {photo(mine)}
        <span className="-mx-2 z-10 rounded-full bg-white px-1 text-brand shadow">⇄</span>
        {photo(theirs)}
      </div>
      <div className="min-w-0 flex-1">
        <div className="truncate font-medium">{label}</div>
        <div className="truncate text-sm text-stone-500">
          {incoming ? t("offers.from") : t("offers.to")}: {other.name} · {timeAgo(o.updatedAt, lang)}
        </div>
        {cash && <div className="truncate text-xs text-stone-500">{cash}</div>}
        {confirmProgress(o, incoming, t) && <div className="mt-0.5 text-xs font-semibold text-brand">{confirmProgress(o, incoming, t)}</div>}
        {/* Телефонда ҳолат ном остида: ном қисилиб қолмасин. */}
        <div className="mt-1 sm:hidden">
          <OfferBadge status={o.status} closeReason={o.closeReason} />
        </div>
      </div>
      <div className="hidden shrink-0 sm:block">
        <OfferBadge status={o.status} closeReason={o.closeReason} />
      </div>
    </>
  );
  const cls = "card flex items-center gap-3 p-3 transition hover:shadow-md sm:gap-4 sm:p-4";
  // Белгилаш режимида қатор босилса — белги қўйилади/олинади, таклиф очилмайди.
  return select ? (
    <div role="button" tabIndex={0} onClick={select.toggle} onKeyDown={(e) => e.key === " " && (e.preventDefault(), select.toggle())}
      className={`${cls} w-full cursor-pointer text-left ${select.checked ? "ring-2 ring-red-300" : ""}`}>
      {body}
    </div>
  ) : (
    // Тугмалар ҳавола ичида эмас, ёнида: ҳавола ичида тугма бўлмасин.
    <div className="card flex items-center gap-2 p-3 transition hover:shadow-md sm:gap-4 sm:p-4">
      <Link href={`/offers/${o.id}`} className="flex min-w-0 flex-1 items-center gap-3 sm:gap-4">{body}</Link>
      <QuickActions o={o} incoming={incoming} onDone={onChanged} />
    </div>
  );
}

export default function OffersPage() {
  const { user } = useRequireAuth();
  const [box, setBox] = useState<"incoming" | "outgoing">("incoming");
  const [shelf, setShelf] = useState<OfferShelf>("active");
  // Архивни тозалаш: белгилаш режими ва белгиланган таклифлар.
  const [selecting, setSelecting] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const { t } = useI18n();
  // Иккала қути битта сўров билан: тепадаги тугмаларда фаол таклифлар сони кўринади.
  const { data, error, loading, reload } = useLoad(() => (user ? api.offers("all") : Promise.resolve([])), [user?.id]);

  if (!user) return <Spinner />;
  const all = data ?? [];
  const inBox = (b: "incoming" | "outgoing") => all.filter((o) => (b === "incoming" ? o.toUser.id : o.fromUser.id) === user.id);
  const list = inBox(box);
  const count = (b: "incoming" | "outgoing", sh: OfferShelf) => inBox(b).filter((o) => offerShelf(o) === sh).length;
  const groups = groupOffers(list, shelf);
  const archived = shelf === "archive" ? groups.flatMap((g) => g.offers.map((o) => o.id)) : [];
  const stopSelecting = () => {
    setSelecting(false);
    setPicked([]);
  };
  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  async function removePicked() {
    if (!picked.length || !confirm(t("offers.deleteSelectedConfirm", { n: picked.length }))) return;
    setBusy(true);
    try {
      await api.hideOffers(picked);
      stopSelecting();
      reload();
    } catch (e) {
      alert(e instanceof Error ? e.message : t("common.error"));
    } finally {
      setBusy(false);
    }
  }
  const tab = (on: boolean) => `rounded-lg px-4 py-2 text-sm font-medium ${on ? "bg-white shadow" : "text-stone-600"}`;

  return (
    <>
      <h1 className="mb-5 text-2xl font-bold">{t("nav.offers")}</h1>
      <div className="mb-4 inline-flex rounded-xl bg-stone-200 p-1">
        {(["incoming", "outgoing"] as const).map((b) => {
          const n = count(b, "active");
          return (
            <button key={b} onClick={() => { setBox(b); stopSelecting(); }} className={tab(box === b)}>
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
                onClick={() => { setShelf(sh); stopSelecting(); }}
                className={`-mb-px border-b-2 px-3 pb-2 text-sm font-semibold ${shelf === sh ? "border-brand text-stone-900" : "border-transparent text-stone-500 hover:text-stone-700"}`}
              >
                {sh === "active" ? t("offers.active") : t("offers.archive")} ({count(box, sh)})
              </button>
            ))}
          </div>
          {archived.length > 0 &&
            (!selecting ? (
              <div className="mb-4 flex justify-end">
                <button className="btn-ghost !py-1.5 text-sm" onClick={() => setSelecting(true)}>{t("offers.select")}</button>
              </div>
            ) : (
              <div className="sticky top-[calc(var(--header-h,0px)+0.5rem)] z-10 mb-4 flex flex-wrap items-center gap-2 rounded-2xl bg-white p-3 shadow-md ring-1 ring-stone-200">
                <label className="flex cursor-pointer items-center gap-2 text-sm font-medium">
                  <input type="checkbox" className="h-5 w-5 accent-brand" checked={picked.length === archived.length}
                    onChange={() => setPicked(picked.length === archived.length ? [] : archived)} />
                  {picked.length === archived.length ? t("offers.unselectAll") : t("offers.selectAll")}
                </label>
                <span className="text-sm text-stone-500">{t("offers.selected", { n: picked.length })}</span>
                <div className="ml-auto flex gap-2">
                  <button className="btn-danger !py-1.5 text-sm" disabled={!picked.length || busy} onClick={removePicked}>
                    {t("offers.deleteSelected", { n: picked.length })}
                  </button>
                  <button className="btn-ghost !py-1.5 text-sm" onClick={stopSelecting}>{t("offers.selectCancel")}</button>
                </div>
              </div>
            ))}
          {groups.length === 0 ? (
            <p className="py-10 text-center text-stone-500">{shelf === "active" ? t("offers.emptyActive") : t("offers.emptyArchive")}</p>
          ) : (
            <div className="space-y-6">
              {groups.map((g) => (
                <section key={g.key} className="space-y-3">
                  <h2 className="text-sm font-semibold text-stone-500">
                    {t(g.key)} · {g.offers.length}
                  </h2>
                  {g.offers.map((o) => (
                    <OfferRow key={o.id} o={o} incoming={box === "incoming"}
                      select={selecting ? { checked: picked.includes(o.id), toggle: () => toggle(o.id) } : undefined} onChanged={reload} />
                  ))}
                </section>
              ))}
            </div>
          )}
        </>
      )}
    </>
  );
}
