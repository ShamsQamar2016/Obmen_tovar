"use client";

import { categoryLabel, districtLabel, formatDate, formatPrice, isFreeOnlyCategory, isPricedKind, itemText, kindLabel, priceNote, regionLabel, sourceLangKey, timeAgo, type Item, type Offer, type TKey } from "@obmen/shared";
import Link from "next/link";
import { landingHref } from "@/lib/links";
import { SafetyTips } from "@/components/SafetyTips";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { FreeBadge, ItemCard, ItemPhoto, KindTag } from "@/components/ItemCard";
import { ReportButton } from "@/components/ReportButton";
import { Avatar, DealOverlay, ErrorBox, ItemBadge, NotFoundView, OfferBadge, Spinner } from "@/components/ui";
import { api, type ItemDetail, type ItemHistoryEntry } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { HeartButton } from "@/lib/favorites";
import { ShareButtons } from "@/components/ShareButtons";
import { useLoad } from "@/lib/hooks";
import { plain } from "@/lib/art";
import { useI18n } from "@/lib/i18n";

/**
 * Расмни бутун экранда кўриш: босилган жойни 2.5 баробар катталаштиради, катталашганда сичқонча/бармоқ
 * юрган жой кўринади; ‹ › ёки клавиатура ўқлари билан варақлаш, Esc ёки ✕ ёпади.
 */
function Lightbox({ photos, index, title, onClose }: { photos: string[]; index: number; title: string; onClose: (i: number) => void }) {
  const { t } = useI18n();
  const [i, setI] = useState(index);
  const close = () => onClose(i);
  // Бармоқ билан чапга/ўнгга суриб варақлаш (катталаштирилмаганда).
  const touch = useRef<{ x: number; y: number } | null>(null);
  const [zoom, setZoom] = useState(false);
  const [origin, setOrigin] = useState("50% 50%");
  const go = (d: number) => {
    setZoom(false);
    setI((x) => (x + d + photos.length) % photos.length);
  };

  const closeRef = useRef(close);
  closeRef.current = close;

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeRef.current();
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const point = (x: number, y: number, el: HTMLElement) => {
    const r = el.getBoundingClientRect();
    setOrigin(`${((x - r.left) / r.width) * 100}% ${((y - r.top) / r.height) * 100}%`);
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-black" role="dialog" aria-modal="true" aria-label={title}>
      <div className="flex items-center justify-between px-4 py-3 pt-[calc(0.75rem+env(safe-area-inset-top))] text-white">
        <span className="text-sm font-semibold">{photos.length > 1 ? `${i + 1} / ${photos.length}` : ""}</span>
        <button type="button" onClick={close} className="flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-xl hover:bg-white/25" aria-label={t("common.close")}>✕</button>
      </div>
      <div className="relative min-h-0 flex-1 overflow-hidden">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={photos[i]}
          alt={title}
          onClick={(e) => {
            point(e.clientX, e.clientY, e.currentTarget);
            setZoom((z) => !z);
          }}
          onMouseMove={(e) => zoom && point(e.clientX, e.clientY, e.currentTarget)}
          onTouchStart={(e) => {
            touch.current = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null;
          }}
          onTouchMove={(e) => zoom && e.touches.length === 1 && point(e.touches[0].clientX, e.touches[0].clientY, e.currentTarget)}
          onTouchEnd={(e) => {
            const start = touch.current;
            touch.current = null;
            if (!start || zoom || photos.length < 2) return;
            const dx = e.changedTouches[0].clientX - start.x;
            const dy = e.changedTouches[0].clientY - start.y;
            if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) go(dx < 0 ? 1 : -1);
          }}
          style={{ transform: zoom ? "scale(2.5)" : "none", transformOrigin: origin, touchAction: zoom ? "none" : "pinch-zoom" }}
          className={`h-full w-full select-none object-contain transition-transform duration-200 ${zoom ? "cursor-zoom-out" : "cursor-zoom-in"}`}
          draggable={false}
        />
        {photos.length > 1 && (
          <>
            <button type="button" onClick={() => go(-1)} className="absolute left-2 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 text-2xl text-white hover:bg-white/25" aria-label="‹">‹</button>
            <button type="button" onClick={() => go(1)} className="absolute right-2 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 text-2xl text-white hover:bg-white/25" aria-label="›">›</button>
          </>
        )}
      </div>
      <p className="px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] text-center text-sm text-white/70">{t("photo.zoomHintWeb")}</p>
    </div>
  );
}

/**
 * Эълон расмлари: бармоқ билан чапга/ўнгга суриб варақланади (иловадагидек), пастда нуқталар ва
 * кичик расмлар. Компьютерда ‹ › тугмалари. Босилса — бутун экранда кўриш.
 */
function Gallery({ item, overlay }: { item: Item; overlay?: React.ReactNode }) {
  const { t } = useI18n();
  const [active, setActive] = useState(0);
  const [viewing, setViewing] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const many = item.photos.length > 1;

  const goTo = (i: number, smooth = true) => {
    const el = scroller.current;
    if (!el) return;
    const n = (i + item.photos.length) % item.photos.length;
    el.scrollTo({ left: n * el.clientWidth, behavior: smooth ? "smooth" : "auto" });
    setActive(n);
  };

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
      <div className="group relative">
        <div
          ref={scroller}
          onScroll={(e) => {
            const el = e.currentTarget;
            const i = Math.round(el.scrollLeft / el.clientWidth);
            if (i !== active && i >= 0 && i < item.photos.length) setActive(i);
          }}
          className="flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain rounded-2xl bg-pad [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {item.photos.map((p, i) => (
            <button
              key={p}
              type="button"
              onClick={() => setViewing(true)}
              className="block w-full shrink-0 snap-center snap-always cursor-zoom-in"
              aria-label={t("photo.open")}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={p}
                alt={i === 0 ? item.title : ""}
                loading={i === 0 ? "eager" : "lazy"}
                draggable={false}
                className="aspect-square w-full select-none object-contain"
              />
            </button>
          ))}
        </div>
        {many && (
          <>
            <button
              type="button"
              onClick={() => goTo(active - 1)}
              className="absolute left-2 top-1/2 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-black/35 text-2xl text-white opacity-0 transition hover:bg-black/50 group-hover:opacity-100 sm:flex"
              aria-label="‹"
            >
              ‹
            </button>
            <button
              type="button"
              onClick={() => goTo(active + 1)}
              className="absolute right-2 top-1/2 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-black/35 text-2xl text-white opacity-0 transition hover:bg-black/50 group-hover:opacity-100 sm:flex"
              aria-label="›"
            >
              ›
            </button>
            <div className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center gap-1.5">
              {item.photos.map((p, i) => (
                <span key={p} className={`h-2 rounded-full shadow transition-all ${i === active ? "w-5 bg-white" : "w-2 bg-white/60"}`} />
              ))}
            </div>
          </>
        )}
        {overlay}
      </div>
      {viewing && (
        <Lightbox
          photos={item.photos}
          index={active}
          title={item.title}
          onClose={(i) => {
            setViewing(false);
            if (i !== active) goTo(i, false);
          }}
        />
      )}
      {many && (
        <div className="mt-3 flex gap-2 overflow-x-auto">
          {item.photos.map((p, i) => (
            <button key={p} onClick={() => goTo(i)} className={`h-16 w-16 shrink-0 overflow-hidden rounded-lg ring-2 ${i === active ? "ring-brand" : "ring-transparent"}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p} alt="" className="h-full w-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

type CashMode = "even" | "iPay" | "theyPay";

function OfferForm({ target }: { target: ItemDetail }) {
  const { t } = useI18n();
  const mine = useLoad(() => api.myItems(), []);
  const [open, setOpen] = useState(false);
  // Уй ҳайвонлари алмашувга таклиф қилинмайди: улар фақат текинга ҳадя қилинади.
  const available = (mine.data ?? []).filter((i) => (i.status === "ACTIVE" || i.status === "HIDDEN") && !isFreeOnlyCategory(i.category));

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
      <SafetyTips compact />
      {/* Буюм танлаш ва алмашув шарти бутун экранли ойнада: буюмлар кўп бўлса ҳам топиш осон. */}
      <p className="font-bold text-stone-900">{t("offerForm.startHint")}</p>
      <button className="btn-primary w-full" onClick={() => setOpen(true)}>
        {t("offerForm.send")}
      </button>
      {open && <OfferWizard target={target} items={available} onClose={() => setOpen(false)} />}
    </div>
  );
}

/**
 * Бутун экранли икки қадам: 1) ўз буюмини катта расмлардан танлаш; 2) алмашув шарти
 * (ўзини ўзига / мен пул қўшаман / у менга қўшсин + миқдор) ва хабар, кейин юбориш.
 */
function OfferWizard({ target, items, onClose }: { target: ItemDetail; items: Item[]; onClose: () => void }) {
  const router = useRouter();
  const { t } = useI18n();
  const [step, setStep] = useState<"pick" | "terms">("pick");
  const [selected, setSelected] = useState<string | null>(null);
  const [mode, setMode] = useState<CashMode>("even");
  const [cash, setCash] = useState("");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const chosen = items.find((i) => i.id === selected) ?? null;
  const amount = Number(cash.replace(/\D/g, "")) || 0;
  const needAmount = mode !== "even" && amount <= 0;

  useEffect(() => {
    // Ойна очиқ пайтда орқадаги саҳифа сурилмайди; Esc ёпади.
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  async function submit() {
    if (!selected || needAmount) return;
    setSending(true);
    setError(null);
    try {
      const cashTopUp = mode === "iPay" ? amount : mode === "theyPay" ? -amount : 0;
      const offer = await api.createOffer({ targetItemId: target.id, offeredItemId: selected, cashTopUp, message: message.trim() || null });
      router.push(`/offers/${offer.id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : t("offerForm.sendFailed"));
      setSending(false);
    }
  }

  const option = (m: CashMode, title: string, hint?: string) => {
    const on = mode === m;
    return (
      <div key={m} className={`rounded-2xl border p-4 transition ${on ? "border-brand bg-brand/5 ring-1 ring-brand" : "border-stone-200 bg-white hover:bg-stone-50"}`}>
        <label className="flex cursor-pointer items-center gap-3">
          <input type="radio" name="cash-mode" checked={on} onChange={() => setMode(m)} className="h-5 w-5 shrink-0 accent-brand" />
          <span>
            <span className="block font-semibold">{title}</span>
            {hint && <span className="block text-xs text-stone-500">{hint}</span>}
          </span>
        </label>
        {on && m !== "even" && (
          <input
            className="input mt-3"
            inputMode="numeric"
            autoFocus
            placeholder={t("offerForm.amount")}
            value={cash}
            onChange={(e) => setCash(e.target.value.replace(/[^\d\s]/g, ""))}
          />
        )}
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-stone-50" role="dialog" aria-modal="true" aria-label={step === "pick" ? t("offerForm.chooseItem") : t("offerForm.terms")}>
      <div className="flex items-center gap-3 border-b border-stone-200 bg-white px-4 py-3 pt-[calc(0.75rem+env(safe-area-inset-top))]">
        <h2 className="flex-1 text-lg font-bold">{step === "pick" ? t("offerForm.chooseItem") : t("offerForm.terms")}</h2>
        <button type="button" onClick={onClose} className="px-2 text-2xl leading-none text-stone-700" aria-label={t("common.close")}>✕</button>
      </div>
      <div className="flex-1 overflow-y-auto p-3">
        {step === "pick" ? (
          <div className="mx-auto grid max-w-4xl grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {items.map((i) => {
              const on = selected === i.id;
              return (
                <button
                  key={i.id}
                  type="button"
                  onClick={() => setSelected(i.id)}
                  aria-pressed={on}
                  className={`card relative overflow-hidden text-left transition ${on ? "ring-4 ring-brand" : "hover:shadow-md"}`}
                >
                  <ItemPhoto item={i} className="aspect-square w-full" />
                  {on && <span className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full bg-brand text-lg font-black text-white">✓</span>}
                  <span className="block p-2.5">
                    <span className="line-clamp-2 font-medium">{i.title}</span>
                    {i.status === "HIDDEN" && <span className="text-xs text-stone-400">{t("offerForm.hidden")}</span>}
                  </span>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="mx-auto max-w-xl space-y-3">
            {chosen && (
              <div className="card flex items-center gap-2 p-2.5">
                <ItemPhoto item={chosen} className="h-14 w-14 shrink-0 rounded-xl" />
                <span className="line-clamp-2 min-w-0 flex-1 text-sm font-semibold">{chosen.title}</span>
                <span className="text-xl text-brand">⇄</span>
                <span className="line-clamp-2 min-w-0 flex-1 text-right text-sm font-semibold">{target.title}</span>
                <ItemPhoto item={target} className="h-14 w-14 shrink-0 rounded-xl" />
              </div>
            )}
            <button type="button" onClick={() => setStep("pick")} className="text-sm font-semibold text-brand hover:underline">{t("offerForm.otherItem")}</button>
            {option("even", t("offerForm.even"), t("offerForm.evenHint"))}
            {option("iPay", t("offerForm.iPay"))}
            {option("theyPay", t("offerForm.theyPay"))}
            <div>
              <label className="label" htmlFor="msg">{t("offerForm.message")}</label>
              <textarea id="msg" className="input min-h-20" maxLength={1000} placeholder={t("offerForm.messagePlaceholder")} value={message} onChange={(e) => setMessage(e.target.value)} />
            </div>
          </div>
        )}
      </div>
      <div className="border-t border-stone-200 bg-white p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
        {error && <p className="mx-auto mb-2 max-w-4xl rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        {step === "pick" ? (
          <button className="btn-primary mx-auto block w-full max-w-4xl" onClick={() => setStep("terms")} disabled={!selected}>
            {selected ? t("offerForm.next") : t("offerForm.pickHint")}
          </button>
        ) : (
          <button className="btn-primary mx-auto block w-full max-w-xl" onClick={submit} disabled={sending || needAmount}>
            {sending ? t("offerForm.sending") : needAmount ? t("offerForm.needAmount") : t("offerForm.send")}
          </button>
        )}
      </div>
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

/**
 * Сотув ва ижара: харидор эгасига ёзади (OLX'даги каби). Аввал ёзган бўлса, ўша суҳбат очилади.
 * Пул сайт орқали ўтмайди: учрашиб, буюмни кўриб тўланади.
 */
function ContactSellerForm({ target }: { target: ItemDetail }) {
  const router = useRouter();
  const { t } = useI18n();
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const rent = target.kind === "rent";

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
      <textarea className="input min-h-24" maxLength={1000} placeholder={t("sale.messagePlaceholder")} value={message} onChange={(e) => setMessage(e.target.value)} />
      <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">⚠️ {t("sale.note")}</p>
      {error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      <button className="btn-primary w-full py-3 text-base" onClick={submit} disabled={sending}>
        {sending ? t("offerForm.sending") : t(rent ? "rent.contact" : "sale.contact")}
      </button>
    </div>
  );
}

/** Сотувчининг телефони (фақат у рухсат берган бўлса): аввал яширин, босилгач кўринади. */
function PhoneReveal({ phone }: { phone: string }) {
  const { t } = useI18n();
  const [shown, setShown] = useState(false);
  if (!shown) {
    return (
      <button type="button" className="btn-ghost w-full justify-center" onClick={() => setShown(true)}>
        {t("item.showPhone")}
      </button>
    );
  }
  return (
    <a href={`tel:${phone.replace(/[^+\d]/g, "")}`} className="btn-ghost w-full justify-center font-semibold">
      {t("item.call")}: {phone}
    </a>
  );
}

/** Нарх, тури ва ҳолати: эълон саҳифасида сарлавҳа тагида. */
function PriceBlock({ item }: { item: Item }) {
  const { t, lang } = useI18n();
  const note = priceNote(item, lang);
  if (!note && !item.condition) return null;
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      {isPricedKind(item.kind) && <span className="font-semibold">{plain(kindLabel(item.kind, lang))}</span>}
      {note && <span className="text-stone-600">{note}</span>}
      {item.condition && (
        <span className="rounded-full bg-pad px-3 py-1 text-sm font-medium text-ink">
          {t("item.condition")}: {t(`cond.${item.condition}` as TKey)}
        </span>
      )}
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
      {!item.free && !isPricedKind(item.kind) && (item.status === "ACTIVE" || item.status === "HIDDEN") && (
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
        <h3 className="mb-2 font-semibold">{t(item.free ? "free.requests" : isPricedKind(item.kind) ? (item.kind === "rent" ? "rent.request" : "sale.request") : "owner.incoming")}</h3>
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
                  <div className="text-xs text-stone-500">{o.offeredItem ? o.fromUser.name : t(isPricedKind(item.kind) ? (item.kind === "rent" ? "rent.request" : "sale.request") : "free.request")} · {timeAgo(o.createdAt, lang)}</div>
                </div>
                <OfferBadge status={o.status} closeReason={o.closeReason} />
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
  const { data: item, error, notFound, loading, reload, setData } = useLoad(() => api.item(id), [id, user?.id], initial);
  // Эълон энди қўйилган бўлса, таржимаси фонда бир неча сонияда тайёр бўлади: саҳифани қайта очмасдан
  // кўрсатиш учун бир неча марта жимгина қайта сўраймиз.
  const trTries = useRef(0);
  useEffect(() => {
    if (!item || item.tr || user?.id === item.owner.id || trTries.current >= 4) return;
    if (Date.now() - new Date(item.createdAt).getTime() > 3 * 60_000) return;
    const timer = setTimeout(() => {
      trTries.current++;
      api
        .item(id)
        .then((fresh) => fresh.tr && setData(fresh))
        .catch(() => {});
    }, 6000);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item, user?.id, id]);

  // Эълон энди қўйилган бўлса (?created=1): бир марта табрик хабари; манзилдан параметрни олиб ташлаймиз.
  const [justCreated, setJustCreated] = useState(false);
  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.get("created") !== "1") return;
    setJustCreated(true);
    url.searchParams.delete("created");
    window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
  }, []);
  // Автоматик таржима ўрнига асл матнни кўрсатиш.
  const [showOriginal, setShowOriginal] = useState(false);

  if (loading && !item) return <Spinner />;
  if (notFound && !item) return <NotFoundView title={t("notFound.itemTitle")} text={t("notFound.itemText")} />;
  if (error && !item) return <ErrorBox message={error} onRetry={reload} />;
  if (!item) return null;

  const isOwner = user?.id === item.owner.id;
  const shown = itemText(item, user?.id);
  const text = showOriginal ? { title: item.title, description: item.description } : shown;
  const fromKey = sourceLangKey(item.tr?.from);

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
            {item.free && <FreeBadge label={t("free.badge")} className="mb-3 text-[1.15rem]" />}
            {!item.free && !isPricedKind(item.kind) && <KindTag kind="swap" className="mb-3 text-[1.15rem]">{plain(kindLabel("swap", lang))}</KindTag>}
            {isPricedKind(item.kind) && (
              <KindTag kind={item.kind} className="mb-3 max-w-full text-[1.6rem] sm:text-[2.05rem]">
                <span className="truncate">{formatPrice(item, lang) ?? plain(kindLabel(item.kind, lang))}</span>
              </KindTag>
            )}
            <div className="text-sm text-stone-500">
              <Link href={landingHref(item.category, "")} className="hover:text-stone-800 hover:underline">{categoryLabel(item.category, lang)}</Link>
              {" · "}
              <Link href={landingHref(item.category, item.city)} className="hover:text-stone-800 hover:underline">📍 {regionLabel(item.city, lang)}</Link>
              {item.district && <span>, {districtLabel(item.city, item.district, lang)}</span>}
            </div>
            <div className="mt-1 flex items-start gap-3">
              <h1 className="display min-w-0 flex-1 text-balance text-[1.75rem] sm:text-4xl">{text.title}</h1>
              {!isOwner && item.status === "ACTIVE" && <HeartButton itemId={item.id} variant="plain" className="shrink-0" />}
              {isOwner && item.status === "ACTIVE" && (
                <span title={t("item.listedMark")} aria-label={t("item.listedMark")} className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-green-600 text-lg font-extrabold text-white">✓</span>
              )}
            </div>
            <div className="mt-1 text-sm text-stone-500">
              {timeAgo(item.createdAt, lang)} · 👁 {item.views}
              {item.offersCount > 0 && ` · ${t("item.offersCount", { n: item.offersCount })}`}
            </div>
            <div className="mt-3">
              <PriceBlock item={item} />
            </div>
            {item.status === "ACTIVE" && <ShareButtons path={`/items/${item.id}`} title={text.title} />}
          </div>


          {text.description && <p className="whitespace-pre-line text-stone-700">{text.description}</p>}
          {shown.translated && (
            <p className="-mt-2 flex flex-wrap items-center gap-x-2 text-sm text-stone-500">
              <span>{fromKey ? t("tr.auto", { lang: t(fromKey) }) : t("tr.autoShort")}</span>
              <button type="button" onClick={() => setShowOriginal((v) => !v)} className="font-medium text-brand hover:underline">
                {t(showOriginal ? "tr.showTranslation" : "tr.showOriginal")}
              </button>
            </p>
          )}

          <Link href={`/users/${item.owner.id}`} className="card flex items-center gap-3 p-3 hover:bg-stone-50">
            <Avatar name={item.owner.name} url={item.owner.avatarUrl} />
            <div>
              <div className="font-medium">{item.owner.name}</div>
              <div className="text-xs text-stone-500">{t("item.memberSince", { date: formatDate(item.owner.createdAt, lang) })}</div>
            </div>
          </Link>
          {!isOwner && item.status === "ACTIVE" && item.owner.phone && <PhoneReveal phone={item.owner.phone} />}
          {!isOwner && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <ReportButton target={{ itemId: item.id }} ownerId={item.owner.id} />
              {user?.isAdmin && <AdminItemActions id={item.id} title={item.title} status={item.status} onDone={reload} />}
            </div>
          )}

          {/* Алмашувнинг ўзи расмда: шу буюм ва унинг ёнидаги сизнинг буюмингиз учун бўш супа. */}
          {!isOwner && item.status === "ACTIVE" && !item.free && !isPricedKind(item.kind) && <SwapPads item={item} title={text.title} loggedIn={!!user} />}
          <div className="card p-5">
            {isOwner ? (
              <OwnerPanel item={item} onChange={reload} />
            ) : item.status !== "ACTIVE" ? (
              <p className="text-center text-stone-600">{t("item.notAvailable")}</p>
            ) : user ? (
              <>
                {item.free && <h2 className="mb-4 text-lg font-semibold">{t("free.title")}</h2>}
                {item.free ? <FreeRequestForm target={item} /> : isPricedKind(item.kind) ? <ContactSellerForm target={item} /> : <OfferForm target={item} />}
              </>
            ) : !authLoading ? (
              <div className="text-center">
                <p className="mb-3 text-stone-600">{t(item.free ? "free.loginToWant" : isPricedKind(item.kind) ? "sale.loginToContact" : "item.loginToOffer")}</p>
                <Link href={`/login?next=/items/${item.id}`} className="btn-primary">{t("login.telegram")}</Link>
              </div>
            ) : null}
          </div>
        </div>
      </div>
      {item.tradesCount > 0 && <History id={item.id} />}
      <Similar id={item.id} />
    </>
  );
}

/** Иккита супа: чапда — эълондаги буюм, ўнгда — сизникига жой. Босилса, буюм қўшиш ёки кириш саҳифаси очилади. */
function SwapPads({ item, title, loggedIn }: { item: Item; title: string; loggedIn: boolean }) {
  const { t } = useI18n();
  return (
    <div className="stage grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 rounded-2xl px-3 pb-4 pt-5 text-center text-white">
      <span className="flex min-w-0 flex-col items-center gap-3">
        <span className="podium podium-sun flex w-32 justify-center pb-4">
          <ItemPhoto item={item} className="h-[88px] w-[88px] overflow-hidden rounded-xl ring-4 ring-white" />
        </span>
        <span className="line-clamp-2 text-sm font-semibold leading-tight">{title}</span>
      </span>
      <svg viewBox="0 0 24 24" className="h-9 w-9 text-sun" fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M4 9.5A8 8 0 0 1 18.5 7M19 3v4.5h-4.5" />
        <path d="M20 14.5A8 8 0 0 1 5.5 17M5 21v-4.5h4.5" />
      </svg>
      <Link href={loggedIn ? "/items/new" : `/login?next=/items/${item.id}`} className="group flex min-w-0 flex-col items-center gap-3">
        <span className="podium podium-sun flex w-32 justify-center pb-4">
          <span className="flex h-[88px] w-[88px] items-center justify-center rounded-xl border-[3px] border-dashed border-white bg-stage text-5xl font-light leading-none transition group-hover:bg-brand">+</span>
        </span>
        <span className="text-sm font-semibold leading-tight">{t("item.yourItem")}</span>
      </Link>
    </div>
  );
}

/** Ўхшаш эълонлар: бошқа шиналарни кўриш учун орқага қайтиб, тоифани қайта танлаш шарт эмас. */
function Similar({ id }: { id: string }) {
  const { t } = useI18n();
  const { data } = useLoad(() => api.similar(id), [id]);
  if (!data?.length) return null;
  return (
    <section className="mt-10">
      <h2 className="display mb-4 text-[1.75rem]">{t("item.similar")}</h2>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
        {data.map((i) => (
          <ItemCard key={i.id} item={i} />
        ))}
      </div>
    </section>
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
