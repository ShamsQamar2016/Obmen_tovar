"use client";

import { MAX_REVIEW_TEXT, formatDate, type Offer, type RatingSummary, type Review, type TKey } from "@obmen/shared";
import Link from "next/link";
import { useState } from "react";
import { Avatar } from "@/components/ui";
import { api } from "@/lib/api";
import { useI18n } from "@/lib/i18n";

/** Юлдузчалар (фақат кўрсатиш). value 0–5, ярим юлдуз ҳам кўринади. */
export function Stars({ value, size = 16 }: { value: number; size?: number }) {
  return (
    <span className="inline-flex" aria-label={`${value} / 5`}>
      {[1, 2, 3, 4, 5].map((i) => {
        const fill = Math.max(0, Math.min(1, value - (i - 1)));
        return (
          <span key={i} className="relative inline-block" style={{ width: size, height: size }}>
            <Star size={size} color="#e7e5e4" />
            <span className="absolute inset-0 overflow-hidden" style={{ width: `${fill * 100}%` }}>
              <Star size={size} color="#f59e0b" />
            </span>
          </span>
        );
      })}
    </span>
  );
}

function Star({ size, color }: { size: number; color: string }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
      <path fill={color} d="M12 2.6l2.9 6 6.6.8-4.9 4.6 1.3 6.5L12 17.3l-5.9 3.2 1.3-6.5L2.5 9.4l6.6-.8z" />
    </svg>
  );
}

/** Профилдаги қисқа кўриниш: ★★★★☆ 4.3 · 12 та баҳо */
export function RatingBadge({ rating }: { rating: RatingSummary }) {
  const { t } = useI18n();
  if (!rating.count || rating.avg === null) return <span className="text-sm text-stone-500">{t("review.none")}</span>;
  return (
    <span className="inline-flex items-center gap-1.5 text-sm">
      <Stars value={rating.avg} />
      <b className="text-stone-800">{rating.avg.toFixed(1)}</b>
      <span className="text-stone-500">· {t("review.count", { n: rating.count })}</span>
    </span>
  );
}

export function ReviewCard({ review, title, actions }: { review: Review; title?: string; actions?: React.ReactNode }) {
  const { lang } = useI18n();
  return (
    <div className="rounded-xl bg-stone-50 p-3.5">
      {title && <div className="mb-1.5 text-xs font-medium uppercase tracking-wide text-stone-500">{title}</div>}
      <div className="flex items-center gap-2.5">
        <Link href={`/users/${review.author.id}`}>
          <Avatar name={review.author.name} url={review.author.avatarUrl} size={32} />
        </Link>
        <div className="min-w-0 flex-1">
          <Link href={`/users/${review.author.id}`} className="block truncate text-sm font-medium hover:underline">{review.author.name}</Link>
          <div className="flex items-center gap-2">
            <Stars value={review.rating} size={14} />
            <span className="text-xs text-stone-500">{formatDate(review.updatedAt, lang)}</span>
          </div>
        </div>
        {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
      </div>
      {review.text && <p className="mt-2 whitespace-pre-line text-sm text-stone-700">{review.text}</p>}
    </div>
  );
}

/** Якунланган алмашув саҳифасида: шерикни баҳолаш формаси ва шерик қўйган баҳо. */
export function TradeReview({ offer, meId, onSaved }: { offer: Offer; meId: string; onSaved: (r: Review) => void }) {
  const { t } = useI18n();
  const mine = offer.myReview ?? null;
  const other = offer.fromUser.id === meId ? offer.toUser : offer.fromUser;
  const [rating, setRating] = useState(mine?.rating ?? 0);
  const [hover, setHover] = useState(0);
  const [text, setText] = useState(mine?.text ?? "");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const shown = hover || rating;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!rating) return setMsg({ ok: false, text: t("review.pickStars") });
    setBusy(true);
    setMsg(null);
    try {
      onSaved(await api.review(offer.id, rating, text.trim() || null));
      setMsg({ ok: true, text: t("review.saved") });
    } catch (err) {
      setMsg({ ok: false, text: err instanceof Error ? err.message : t("common.error") });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card space-y-4 p-5">
      <form onSubmit={submit} className="space-y-3">
        <div>
          <h2 className="text-lg font-semibold">{mine ? t("review.yours") : t("review.title")}</h2>
          {!mine && <p className="text-sm text-stone-600">{t("review.hint")}</p>}
        </div>
        <div className="flex items-center gap-1" onMouseLeave={() => setHover(0)} role="radiogroup" aria-label={t("review.pickStars")}>
          {[1, 2, 3, 4, 5].map((i) => (
            <button
              key={i}
              type="button"
              role="radio"
              aria-checked={rating === i}
              aria-label={`${i} — ${t(`review.r${i}` as TKey)}`}
              className="rounded-lg p-0.5 transition active:scale-90"
              onMouseEnter={() => setHover(i)}
              onClick={() => setRating(i)}
            >
              <Star size={36} color={i <= shown ? "#f59e0b" : "#e7e5e4"} />
            </button>
          ))}
          <span className="ml-2 text-sm font-medium text-stone-700">{shown ? t(`review.r${shown}` as TKey) : ""}</span>
        </div>
        <textarea
          className="input min-h-20"
          maxLength={MAX_REVIEW_TEXT}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={t("review.placeholder")}
          aria-label={t("review.placeholder")}
        />
        <div className="flex flex-wrap items-center gap-3">
          <button className="btn-primary" disabled={busy}>{busy ? t("common.saving") : mine ? t("review.update") : t("review.submit")}</button>
          {msg && <span className={`text-sm ${msg.ok ? "text-emerald-700" : "text-red-700"}`}>{msg.text}</span>}
        </div>
      </form>
      {offer.partnerReview && <ReviewCard review={offer.partnerReview} title={t("review.partner", { name: other.name })} />}
    </section>
  );
}
