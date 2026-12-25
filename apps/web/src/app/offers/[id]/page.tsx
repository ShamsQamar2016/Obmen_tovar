"use client";

import { Icon } from "@/components/Icon";
import { closedReasonText, describeCash, formatPrice, itemText, isPricedKind, isRisky, type Message, type Offer, tashkentDay } from "@obmen/shared";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ItemPhoto } from "@/components/ItemCard";
import { TradeReview } from "@/components/Reviews";
import { Avatar, ErrorBox, NotFoundView, OfferBadge, Spinner } from "@/components/ui";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useLoad, useRequireAuth } from "@/lib/hooks";
import { useI18n } from "@/lib/i18n";

function Side({ title, offer, which }: { title: string; offer: Offer; which: "offered" | "target" }) {
  const { user } = useAuth();
  const item = which === "offered" ? offer.offeredItem : offer.targetItem;
  const owner = which === "offered" ? offer.fromUser : offer.toUser;
  if (!item) return <GiftSide offer={offer} />;
  return (
    <Link href={`/items/${item.id}`} className="card block overflow-hidden hover:shadow-md">
      <ItemPhoto item={item} className="aspect-[4/3] w-full" />
      <div className="p-3">
        <div className="text-xs text-stone-500">{title}</div>
        <div className="truncate font-semibold">{itemText(item, user?.id).title}</div>
        <div className="mt-1 flex items-center gap-1.5 text-sm text-stone-600">
          <Avatar name={owner.name} url={owner.avatarUrl} size={20} /> {owner.name}
        </div>
      </div>
    </Link>
  );
}

/** Сотув/ижара суҳбатида: битта эълон карточкаси (нархи билан) ва ким билан ёзишаётганингиз. */
function ListingSide({ offer, other }: { offer: Offer; other: Offer["fromUser"] }) {
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const item = offer.targetItem;
  const price = formatPrice(item, lang);
  return (
    <Link href={`/items/${item.id}`} className="card flex items-center gap-4 overflow-hidden p-3 hover:shadow-md">
      <ItemPhoto item={item} className="h-24 w-28 shrink-0 rounded-xl" />
      <div className="min-w-0">
        <div className="text-xs font-semibold uppercase tracking-wide text-stone-500">{t(item.kind === "rent" ? "rent.chatTitle" : "sale.chatTitle")}</div>
        <div className="truncate text-lg font-semibold">{itemText(item, user?.id).title}</div>
        {price && <div className="font-bold text-stone-900">{price}</div>}
        <div className="mt-1 flex items-center gap-1.5 text-sm text-stone-600">
          <Avatar name={other.name} url={other.avatarUrl} size={20} /> {other.name}
        </div>
      </div>
    </Link>
  );
}

/** Текин буюмга сўровда сўровчи томонида буюм йўқ: «🎁 Эвазига ҳеч нарса». */
function GiftSide({ offer }: { offer: Offer }) {
  const { t } = useI18n();
  return (
    <div className="card overflow-hidden">
      <div className="flex aspect-[4/3] w-full items-center justify-center bg-pad"><Icon name="gift" className="h-14 w-14" /></div>
      <div className="p-3">
        <div className="text-xs text-stone-500">{t("free.tile")}</div>
        <div className="font-semibold leading-tight">{t("free.nothing")}</div>
        <div className="mt-1 flex items-center gap-1.5 text-sm text-stone-600">
          <Avatar name={offer.fromUser.name} url={offer.fromUser.avatarUrl} size={20} /> {offer.fromUser.name}
        </div>
      </div>
    </div>
  );
}

function Chat({ offer, meId }: { offer: Offer; meId: string }) {
  const { t, lang } = useI18n();
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const last = useRef<string | undefined>(undefined);
  const closed = offer.status === "REJECTED" || offer.status === "CANCELLED";

  useEffect(() => {
    let stop = false;
    const poll = async () => {
      try {
        const fresh = await api.messages(offer.id, last.current);
        if (!stop && fresh.length) {
          last.current = fresh[fresh.length - 1].createdAt;
          setMessages((m) => [...m, ...fresh.filter((f) => !m.some((x) => x.id === f.id))]);
        }
      } catch {
        /* кейинги сафар */
      }
    };
    void poll();
    const t = setInterval(poll, 4000);
    return () => {
      stop = true;
      clearInterval(t);
    };
  }, [offer.id]);

  // Фақат суҳбат ойнасининг ўзи пастга сурилади: бутун саҳифа суҳбатга сакраб кетмасин.
  useEffect(() => {
    const el = box.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [messages.length]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    setSending(true);
    try {
      const m = await api.sendMessage(offer.id, text);
      // `last` сурилмайди: икки сўров орасида шеригимиз ёзган хабар кейинги сўровда келади.
      setMessages((prev) => (prev.some((x) => x.id === m.id) ? prev : [...prev, m]));
      setText("");
    } catch (err) {
      alert(err instanceof Error ? err.message : t("offerForm.sendFailed"));
    } finally {
      setSending(false);
    }
  }

  return (
    <section className="card flex flex-col">
      <h2 className="border-b border-stone-100 px-4 py-3 font-semibold">{t("chat.title")}</h2>
      <div ref={box} className="max-h-96 min-h-40 space-y-2 overflow-y-auto p-4">
        {offer.message && (
          <div className={`flex ${offer.fromUser.id === meId ? "justify-end" : "justify-start"}`}>
            <div className="max-w-[80%] whitespace-pre-line rounded-2xl bg-amber-50 px-3.5 py-2 text-sm">
              <div className="text-xs text-amber-700">{t("chat.intro")} · {offer.fromUser.name}</div>
              {offer.message}
            </div>
          </div>
        )}
        {offer.message && offer.fromUser.id !== meId && isRisky(offer.message) && <RiskWarning text={t("chat.riskWarning")} />}
        {messages.map((m) => (
          <div key={m.id}>
          <div className={`flex ${m.senderId === meId ? "justify-end" : "justify-start"}`}>
            <div className={`max-w-[80%] whitespace-pre-line rounded-2xl px-3.5 py-2 text-sm ${m.senderId === meId ? "rounded-br-sm bg-brand text-white" : "rounded-bl-sm bg-stone-100"}`}>
              {m.text}
              <div className={`mt-0.5 text-right text-[10px] ${m.senderId === meId ? "text-white/70" : "text-stone-400"}`}>
                {new Date(m.createdAt).toLocaleTimeString(lang === "zh" ? "zh-CN" : "ru-RU", { hour: "2-digit", minute: "2-digit" })}
              </div>
            </div>
          </div>
          {/* Суҳбатдош олдиндан тўлов, карта, SMS код ёки бегона ҳавола ҳақида ёзса — огоҳлантириш. */}
          {m.senderId !== meId && isRisky(m.text) && <RiskWarning text={t("chat.riskWarning")} />}
          </div>
        ))}
        {!messages.length && !offer.message && <p className="py-6 text-center text-sm text-stone-400">{t("chat.empty")}</p>}
      </div>
      {!closed && (
        <form onSubmit={send} className="flex gap-2 border-t border-stone-100 p-3">
          <input className="input" placeholder={t("chat.placeholder")} value={text} onChange={(e) => setText(e.target.value)} maxLength={2000} />
          <button className="btn-primary shrink-0" disabled={sending || !text.trim()}><Icon name="send" className="h-5 w-5" /></button>
        </form>
      )}
    </section>
  );
}

export default function OfferPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useRequireAuth();
  const { data: offer, error, notFound, loading, setData, reload } = useLoad(() => (user ? api.offer(id) : Promise.resolve(null)), [id, user?.id]);
  const [busy, setBusy] = useState(false);
  /** «Ҳа, алмашув бўлди» босилганда саҳифанинг ўзида аниқ савол ва «Ҳа / Йўқ» тугмалари чиқади. */
  const [asking, setAsking] = useState(false);
  const { t, lang } = useI18n();

  if (!user || (loading && !offer)) return <Spinner />;
  if (notFound) return <NotFoundView title={t("err.offerNotFound")} />;
  if (error) return <ErrorBox message={error} onRetry={reload} />;
  if (!offer) return null;

  const isTo = offer.toUser.id === user.id;
  const isFrom = offer.fromUser.id === user.id;
  const other = isTo ? offer.fromUser : offer.toUser;
  const myConfirmed = isTo ? offer.toConfirmed : offer.fromConfirmed;
  const otherConfirmed = isTo ? offer.fromConfirmed : offer.toConfirmed;
  const cash = describeCash(offer.cashTopUp, offer.fromUser.name, offer.toUser.name, lang);
  /** Текин буюмга сўров: сўровчи эвазига ҳеч нарса бермайди. */
  const free = !offer.offeredItem;
  /** Сотув ёки ижара бўйича ёзишма: қабул/тасдиқ йўқ, фақат суҳбат. */
  const chat = free && isPricedKind(offer.targetItem.kind);

  async function act(action: "accept" | "reject" | "cancel" | "confirm", ask?: string) {
    if (ask && !confirm(ask)) return;
    setBusy(true);
    try {
      setData(await api.offerAction(id, action));
    } catch (e) {
      alert(e instanceof Error ? e.message : t("common.error"));
      void reload();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="flex items-center justify-between gap-3">
        <Link href="/offers" className="text-sm text-stone-500 hover:underline">{t("offer.back")}</Link>
        <OfferBadge status={offer.status} closeReason={offer.closeReason} />
      </div>

      {chat ? (
        <ListingSide offer={offer} other={other} />
      ) : (
        <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 sm:gap-4">
          <Side title={isFrom ? t("offer.youGive") : t("offer.theyGive", { name: offer.fromUser.name })} offer={offer} which="offered" />
          <div className="text-2xl text-brand sm:text-3xl">⇄</div>
          <Side title={isTo ? t("offer.youGive") : t("offer.theyGive", { name: offer.toUser.name })} offer={offer} which="target" />
        </div>
      )}

      {cash && <div className="rounded-xl bg-amber-50 p-3 text-center text-sm text-amber-900">{cash}</div>}

      <section className="card space-y-3 p-5">
        {chat && offer.status === "PENDING" && (
          <>
            {isTo && <p className="text-stone-700">{t("sale.incomingText", { name: offer.fromUser.name })}</p>}
            <p className="text-sm text-stone-600">{t("sale.chatHint")}</p>
            <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">{t("sale.note")}</p>
            <button
              className="btn-ghost"
              disabled={busy}
              onClick={() => act(isTo ? "reject" : "cancel", t("sale.closeConfirm"))}
            >
              {t("sale.close")}
            </button>
          </>
        )}
        {!chat && offer.status === "PENDING" && isTo && (
          <>
            <p className="text-stone-700">{t(free ? "free.incomingText" : "offer.incomingText", { name: offer.fromUser.name })}</p>
            <div className="flex flex-wrap gap-2">
              <button className="btn-primary" disabled={busy} onClick={() => act("accept")}>{t(free ? "free.give" : "offer.accept")}</button>
              <button className="btn-ghost" disabled={busy} onClick={() => act("reject", t("offer.rejectConfirm"))}>{t("offer.reject")}</button>
            </div>
            <p className="text-xs text-stone-500">{t(free ? "free.acceptNote" : "offer.acceptNote")}</p>
          </>
        )}
        {!chat && offer.status === "PENDING" && isFrom && (
          <>
            <p className="text-stone-700">{t("offer.waiting", { name: offer.toUser.name })}</p>
            <button className="btn-ghost" disabled={busy} onClick={() => act("cancel", t(free ? "free.withdrawConfirm" : "offer.withdrawConfirm"))}>
              {t(free ? "free.withdraw" : "offer.withdraw")}
            </button>
          </>
        )}
        {offer.status === "ACCEPTED" && (
          <>
            <p className="text-stone-700">
              {t("offer.agreed", { name: other.name })}
              {other.telegramUsername && (
                <>
                  {" "}Telegram: <a className="font-medium text-[#229ED9] hover:underline" href={`https://t.me/${other.telegramUsername}`} target="_blank" rel="noreferrer">@{other.telegramUsername}</a>
                </>
              )}
            </p>
            <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900 ring-1 ring-amber-200/70">{t("safety.meet")}</p>
            <div className="flex flex-wrap gap-2 text-sm">
              <span className={`rounded-full px-3 py-1 ${myConfirmed ? "bg-emerald-100 text-emerald-800" : "bg-stone-100"}`}>{t("offer.you")}: {myConfirmed ? t("offer.youConfirmed") : t("offer.pending")}</span>
              <span className={`rounded-full px-3 py-1 ${otherConfirmed ? "bg-emerald-100 text-emerald-800" : "bg-stone-100"}`}>{other.name}: {otherConfirmed ? t("offer.theyConfirmed") : t("offer.pending")}</span>
            </div>
            {!myConfirmed ? (
              <div className="rounded-2xl border border-emerald-600 bg-emerald-50 p-4">
                <p className="text-lg font-extrabold text-stone-900">{t(free ? "free.doneTitle" : "offer.doneTitle")}</p>
                <p className="mt-1 text-stone-700">{t(free ? "free.doneHint" : "offer.doneHint")}</p>
                {!asking ? (
                  <button className="btn-primary mt-3" disabled={busy} onClick={() => setAsking(true)}>{t(free ? "free.done" : "offer.done")}</button>
                ) : (
                  <div className="mt-3 rounded-xl bg-white p-3 shadow-sm">
                    <p className="font-semibold text-stone-900">
                      {offer.offeredItem
                        ? t("offer.doneConfirm", {
                            give: itemText(isFrom ? offer.offeredItem : offer.targetItem, user.id).title,
                            get: itemText(isFrom ? offer.targetItem : offer.offeredItem, user.id).title,
                          })
                        : t(isFrom ? "free.doneConfirmGot" : "free.doneConfirmGave", { title: itemText(offer.targetItem, user.id).title })}
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button className="btn-primary" disabled={busy} onClick={() => { setAsking(false); void act("confirm"); }}>{t(free ? "free.doneYes" : "offer.doneYes")}</button>
                      <button className="btn-ghost" disabled={busy} onClick={() => setAsking(false)}>{t("offer.doneNo")}</button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              !otherConfirmed && <p className="text-stone-700">{t("offer.waitOther", { name: other.name })}</p>
            )}
            {offer.autoCompleteAt && (
              <p className="rounded-xl bg-sky-50 px-3 py-2 text-sm text-sky-900">
                {t("offer.autoComplete", { date: tashkentDay(offer.autoCompleteAt) })}
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              <button className="btn-danger" disabled={busy} onClick={() => act("cancel", t("offer.cancelConfirm"))}>{t("offer.cancel")}</button>
            </div>
          </>
        )}
        {offer.status === "COMPLETED" && (
          <div className="text-center">
            <Icon name={free ? "gift" : "check"} className="h-10 w-10 text-brand" />
            <p className="mt-2 font-semibold">{t(free ? "free.completed" : "offer.completed")}</p>
            <p className="text-sm text-stone-600">{t(free ? "free.completedText" : "offer.completedText")}</p>
            {offer.offeredItem && (
              <div className="mt-3 flex flex-wrap justify-center gap-2">
                <Link href={`/items/${isFrom ? offer.targetItem.id : offer.offeredItem.id}`} className="btn-primary">{t("offer.tradeAgain")}</Link>
                <Link href={`/users/${user.id}/chain`} className="btn-ghost">{t("offer.myChain")}</Link>
              </div>
            )}
          </div>
        )}
        {(offer.status === "REJECTED" || offer.status === "CANCELLED") && (
          <p className="text-center text-stone-500">{closedReasonText(offer, lang) ?? t("offer.closed")}</p>
        )}
      </section>

      {offer.status === "COMPLETED" && (
        <TradeReview offer={offer} meId={user.id} onSaved={(r) => setData({ ...offer, myReview: r })} />
      )}

      <Chat offer={offer} meId={user.id} />
    </div>
  );
}

function RiskWarning({ text }: { text: string }) {
  return (
    <p role="alert" className="mr-auto mt-1 max-w-[80%] rounded-xl bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-900 ring-1 ring-amber-300">
      {text}
    </p>
  );
}
