"use client";

import { describeCash, type Message, type Offer } from "@obmen/shared";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ItemPhoto } from "@/components/ItemCard";
import { Avatar, ErrorBox, OfferBadge, Spinner } from "@/components/ui";
import { api } from "@/lib/api";
import { useLoad, useRequireAuth } from "@/lib/hooks";

function Side({ title, offer, which }: { title: string; offer: Offer; which: "offered" | "target" }) {
  const item = which === "offered" ? offer.offeredItem : offer.targetItem;
  const owner = which === "offered" ? offer.fromUser : offer.toUser;
  return (
    <Link href={`/items/${item.id}`} className="card block overflow-hidden hover:shadow-md">
      <ItemPhoto item={item} className="aspect-[4/3] w-full" />
      <div className="p-3">
        <div className="text-xs text-stone-500">{title}</div>
        <div className="truncate font-semibold">{item.title}</div>
        <div className="mt-1 flex items-center gap-1.5 text-sm text-stone-600">
          <Avatar name={owner.name} url={owner.avatarUrl} size={20} /> {owner.name}
        </div>
      </div>
    </Link>
  );
}

function Chat({ offer, meId }: { offer: Offer; meId: string }) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const bottom = useRef<HTMLDivElement>(null);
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

  useEffect(() => {
    bottom.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [messages.length]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    setSending(true);
    try {
      const m = await api.sendMessage(offer.id, text);
      last.current = m.createdAt;
      setMessages((prev) => [...prev, m]);
      setText("");
    } catch (err) {
      alert(err instanceof Error ? err.message : "Юборилмади");
    } finally {
      setSending(false);
    }
  }

  return (
    <section className="card flex flex-col">
      <h2 className="border-b border-stone-100 px-4 py-3 font-semibold">💬 Суҳбат</h2>
      <div className="max-h-96 min-h-40 space-y-2 overflow-y-auto p-4">
        {offer.message && (
          <div className={`flex ${offer.fromUser.id === meId ? "justify-end" : "justify-start"}`}>
            <div className="max-w-[80%] whitespace-pre-line rounded-2xl bg-amber-50 px-3.5 py-2 text-sm">
              <div className="text-xs text-amber-700">Таклиф билан юборилган хабар · {offer.fromUser.name}</div>
              {offer.message}
            </div>
          </div>
        )}
        {messages.map((m) => (
          <div key={m.id} className={`flex ${m.senderId === meId ? "justify-end" : "justify-start"}`}>
            <div className={`max-w-[80%] whitespace-pre-line rounded-2xl px-3.5 py-2 text-sm ${m.senderId === meId ? "rounded-br-sm bg-brand text-white" : "rounded-bl-sm bg-stone-100"}`}>
              {m.text}
              <div className={`mt-0.5 text-right text-[10px] ${m.senderId === meId ? "text-white/70" : "text-stone-400"}`}>
                {new Date(m.createdAt).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" })}
              </div>
            </div>
          </div>
        ))}
        {!messages.length && !offer.message && <p className="py-6 text-center text-sm text-stone-400">Ҳали хабар йўқ</p>}
        <div ref={bottom} />
      </div>
      {!closed && (
        <form onSubmit={send} className="flex gap-2 border-t border-stone-100 p-3">
          <input className="input" placeholder="Хабар ёзинг..." value={text} onChange={(e) => setText(e.target.value)} maxLength={2000} />
          <button className="btn-primary shrink-0" disabled={sending || !text.trim()}>➤</button>
        </form>
      )}
    </section>
  );
}

export default function OfferPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useRequireAuth();
  const { data: offer, error, loading, setData, reload } = useLoad(() => (user ? api.offer(id) : Promise.resolve(null)), [id, user?.id]);
  const [busy, setBusy] = useState(false);

  if (!user || (loading && !offer)) return <Spinner />;
  if (error) return <ErrorBox message={error} onRetry={reload} />;
  if (!offer) return null;

  const isTo = offer.toUser.id === user.id;
  const isFrom = offer.fromUser.id === user.id;
  const other = isTo ? offer.fromUser : offer.toUser;
  const myConfirmed = isTo ? offer.toConfirmed : offer.fromConfirmed;
  const otherConfirmed = isTo ? offer.fromConfirmed : offer.toConfirmed;
  const cash = describeCash(offer.cashTopUp, offer.fromUser.name, offer.toUser.name);

  async function act(action: "accept" | "reject" | "cancel" | "confirm", ask?: string) {
    if (ask && !confirm(ask)) return;
    setBusy(true);
    try {
      setData(await api.offerAction(id, action));
    } catch (e) {
      alert(e instanceof Error ? e.message : "Хатолик");
      void reload();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="flex items-center justify-between gap-3">
        <Link href="/offers" className="text-sm text-stone-500 hover:underline">← Таклифлар</Link>
        <OfferBadge status={offer.status} />
      </div>

      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 sm:gap-4">
        <Side title={isFrom ? "Сиз берасиз" : `${offer.fromUser.name} беради`} offer={offer} which="offered" />
        <div className="text-2xl text-brand sm:text-3xl">⇄</div>
        <Side title={isTo ? "Сиз берасиз" : `${offer.toUser.name} беради`} offer={offer} which="target" />
      </div>

      {cash && <div className="rounded-xl bg-amber-50 p-3 text-center text-sm text-amber-900">💰 {cash}</div>}

      <section className="card space-y-3 p-5">
        {offer.status === "PENDING" && isTo && (
          <>
            <p className="text-stone-700"><b>{offer.fromUser.name}</b> сизга алмашув таклиф қилмоқда. Нима дейсиз?</p>
            <div className="flex flex-wrap gap-2">
              <button className="btn-primary" disabled={busy} onClick={() => act("accept")}>✅ Қабул қилиш</button>
              <button className="btn-ghost" disabled={busy} onClick={() => act("reject", "Таклифни рад этасизми?")}>❌ Рад этиш</button>
            </div>
            <p className="text-xs text-stone-500">Қабул қилсангиз, иккала буюм ҳам банд қилинади ва бошқа таклифлар ёпилади.</p>
          </>
        )}
        {offer.status === "PENDING" && isFrom && (
          <>
            <p className="text-stone-700">⏳ <b>{offer.toUser.name}</b> жавобини кутяпмиз. Жавоб келса Telegram'га хабар келади.</p>
            <button className="btn-ghost" disabled={busy} onClick={() => act("cancel", "Таклифни қайтариб оласизми?")}>Таклифни қайтариб олиш</button>
          </>
        )}
        {offer.status === "ACCEPTED" && (
          <>
            <p className="text-stone-700">
              🤝 <b>Келишилди!</b> {other.name} билан учрашув вақти ва жойини келишиб олинг.
              {other.telegramUsername && (
                <>
                  {" "}Telegram: <a className="font-medium text-[#229ED9] hover:underline" href={`https://t.me/${other.telegramUsername}`} target="_blank" rel="noreferrer">@{other.telegramUsername}</a>
                </>
              )}
            </p>
            <div className="flex flex-wrap gap-2 text-sm">
              <span className={`rounded-full px-3 py-1 ${myConfirmed ? "bg-emerald-100 text-emerald-800" : "bg-stone-100"}`}>Сиз: {myConfirmed ? "✅ тасдиқладингиз" : "кутилмоқда"}</span>
              <span className={`rounded-full px-3 py-1 ${otherConfirmed ? "bg-emerald-100 text-emerald-800" : "bg-stone-100"}`}>{other.name}: {otherConfirmed ? "✅ тасдиқлади" : "кутилмоқда"}</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {!myConfirmed && (
                <button className="btn-primary" disabled={busy} onClick={() => act("confirm", "Буюмни олдингизми? Алмашув бўлганини тасдиқлайсизми?")}>✅ Алмашув бўлди</button>
              )}
              <button className="btn-danger" disabled={busy} onClick={() => act("cancel", "Келишилган алмашувни бекор қиласизми?")}>Бекор қилиш</button>
            </div>
          </>
        )}
        {offer.status === "COMPLETED" && (
          <div className="text-center">
            <div className="text-4xl">🏆</div>
            <p className="mt-2 font-semibold">Алмашув якунланди!</p>
            <p className="text-sm text-stone-600">Янги буюмингиз «Буюмларим»да яширин ҳолатда турибди. Уни қайта алмашувга қўйиб, занжирни давом эттиринг.</p>
            <div className="mt-3 flex flex-wrap justify-center gap-2">
              <Link href={`/items/${isFrom ? offer.targetItem.id : offer.offeredItem.id}`} className="btn-primary">🔄 Яна алмаштириш</Link>
              <Link href={`/users/${user.id}/chain`} className="btn-ghost">📎 Занжирим</Link>
            </div>
          </div>
        )}
        {(offer.status === "REJECTED" || offer.status === "CANCELLED") && (
          <p className="text-center text-stone-500">Бу таклиф ёпилган.</p>
        )}
      </section>

      <Chat offer={offer} meId={user.id} />
    </div>
  );
}
