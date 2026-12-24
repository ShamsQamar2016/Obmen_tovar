"use client";

import { Icon } from "@/components/Icon";
import { offerStatusKey, type CloseReason, type ItemDeal, type ItemStatus, type OfferStatus } from "@obmen/shared";
import Link from "next/link";
import { BrandMark } from "@/components/BrandMark";
import { useI18n } from "@/lib/i18n";

export function Spinner({ label }: { label?: string }) {
  const { t } = useI18n();
  return (
    <div className="flex items-center justify-center gap-3 py-16 text-stone-500">
      <span className="h-5 w-5 animate-spin rounded-full border-2 border-stone-300 border-t-brand" />
      {label ?? t("common.loading")}
    </div>
  );
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  const { t } = useI18n();
  return (
    <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
      {message}
      {onRetry && (
        <button onClick={onRetry} className="ml-3 underline">
          {t("common.retry")}
        </button>
      )}
    </div>
  );
}

/** «Топилмади»: ўчирилган эълон, эски ҳавола ёки мавжуд бўлмаган саҳифа. */
export function NotFoundView({ title, text }: { title?: string; text?: string }) {
  const { t } = useI18n();
  return (
    <div className="mx-auto max-w-lg py-12 text-center">
      <Icon name="search" className="h-10 w-10 text-ink/45" />
      <h1 className="mt-4 text-2xl font-bold">{title ?? t("notFound.title")}</h1>
      <p className="mt-2 text-stone-500">{text ?? t("notFound.text")}</p>
      <Link href="/" className="btn-primary mt-6 inline-flex">
        {t("notFound.home")}
      </Link>
    </div>
  );
}

export function Empty({ title, text, action }: { title: string; text?: string; action?: React.ReactNode }) {
  return (
    <div className="rounded-2xl border-2 border-dashed border-stone-200 px-6 py-14 text-center">
      <BrandMark size={44} className="mx-auto" />
      <h3 className="mt-3 text-lg font-semibold">{title}</h3>
      {text && <p className="mx-auto mt-1 max-w-md text-stone-500">{text}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

const offerColors: Record<OfferStatus, string> = {
  PENDING: "bg-amber-100 text-amber-800",
  ACCEPTED: "bg-sky-100 text-sky-800",
  REJECTED: "bg-stone-200 text-stone-600",
  CANCELLED: "bg-stone-200 text-stone-600",
  COMPLETED: "bg-emerald-100 text-emerald-800",
};

/** closeReason бор бўлса (тизим ўзи ёпган) — «Рад этилган» эмас, «Ёпилган». */
export function OfferBadge({ status, closeReason }: { status: OfferStatus; closeReason?: CloseReason | null }) {
  const { t } = useI18n();
  return (
    <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${offerColors[status]}`}>
      {t(offerStatusKey({ status, closeReason }))}
    </span>
  );
}

const itemColors: Record<ItemStatus, string> = {
  ACTIVE: "bg-emerald-100 text-emerald-800",
  RESERVED: "bg-sky-100 text-sky-800",
  HIDDEN: "bg-stone-200 text-stone-600",
  DELETED: "bg-stone-200 text-stone-600",
  REMOVED: "bg-red-100 text-red-700",
  PENDING: "bg-amber-100 text-amber-800",
};

export function ItemBadge({ status, deal }: { status: ItemStatus; deal?: ItemDeal | null }) {
  const { t } = useI18n();
  if (status === "RESERVED" && deal) {
    // Шерик тасдиқлагунча кулранг; шерик тасдиқлагач ёрқин (энди навбат сизда).
    const bright = deal.partnerConfirmed;
    return (
      <span className={`inline-block rounded-2xl px-2.5 py-0.5 text-xs font-medium leading-snug ${bright ? "bg-sky-600 text-white shadow" : "bg-stone-200 text-stone-600"}`}>
        {t(bright ? "deal.partnerConfirmed" : deal.meConfirmed ? "deal.waitPartner" : "deal.noneConfirmed")}
      </span>
    );
  }
  return (
    <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${itemColors[status]}`}>
      {t(`itemStatus.${status}`)}
    </span>
  );
}

/** Буюм саҳифасида, расм ўртасида: келишилган алмашув ҳолати (фақат эгасига). */
export function DealOverlay({ deal }: { deal: ItemDeal }) {
  const { t } = useI18n();
  const bright = deal.partnerConfirmed;
  return (
    <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-6">
      <div className={`max-w-xs rounded-2xl px-5 py-3 text-center text-base font-bold leading-snug text-white shadow-lg ${bright ? "bg-sky-600/95" : "bg-stone-700/85"}`}>
        {t(bright ? "deal.partnerConfirmed" : deal.meConfirmed ? "deal.waitPartner" : "deal.noneConfirmed")}
      </div>
    </div>
  );
}

export function Avatar({ name, url, size = 40 }: { name: string; url: string | null; size?: number }) {
  if (url) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={url} alt={name} width={size} height={size} className="rounded-full object-cover" style={{ width: size, height: size }} />;
  }
  return (
    <span
      className="inline-flex items-center justify-center rounded-full bg-brand/10 font-semibold text-brand"
      style={{ width: size, height: size, fontSize: size * 0.42 }}
    >
      {name.slice(0, 1).toUpperCase()}
    </span>
  );
}

export function ButtonLink({ href, children, variant = "primary" }: { href: string; children: React.ReactNode; variant?: "primary" | "ghost" }) {
  return (
    <Link href={href} className={variant === "primary" ? "btn-primary" : "btn-ghost"}>
      {children}
    </Link>
  );
}
