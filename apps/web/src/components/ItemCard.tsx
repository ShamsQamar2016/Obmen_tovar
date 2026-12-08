"use client";

import { categoryIcon, regionLabel, timeAgo, type Item } from "@obmen/shared";
import Link from "next/link";
import { useAuth } from "@/lib/auth";
import { HeartButton } from "@/lib/favorites";
import { useI18n } from "@/lib/i18n";
import { ItemBadge } from "./ui";

export function ItemPhoto({ item, className = "" }: { item: Item; className?: string }) {
  if (item.photos[0]) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={item.photos[0]} alt={item.title} className={`object-cover ${className}`} />;
  }
  return (
    <div className={`flex items-center justify-center bg-gradient-to-br from-stone-100 to-stone-200 text-5xl ${className}`}>
      {categoryIcon(item.category)}
    </div>
  );
}

/** Расм бурчагидаги белги: 🎁 — текинга берилади, яшил скрепка — алмашиш учун. */
export function KindMark({ free, label, className = "" }: { free: boolean; label: string; className?: string }) {
  return free ? (
    <span title={label} aria-label={label} className={`flex h-[34px] w-[34px] items-center justify-center rounded-full bg-white text-lg shadow-md ring-2 ring-rose-400 ${className}`}>🎁</span>
  ) : (
    <span title={label} aria-label={label} className={`flex h-[34px] w-[34px] items-center justify-center rounded-full bg-[#16a34a] text-white shadow-md ring-2 ring-white ${className}`}>
      <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48" />
      </svg>
    </span>
  );
}

/** «🎁 Текин» белгиси: текинга бериладиган буюм. */
export function FreeBadge({ label, className = "" }: { label: string; className?: string }) {
  return <span className={`rounded-full bg-rose-500 px-2.5 py-1 text-xs font-bold text-white shadow-sm ${className}`}>{label}</span>;
}

export function ItemCard({ item, showStatus = false }: { item: Item; showStatus?: boolean }) {
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const mine = user?.id === item.owner.id;
  return (
    <div className="card group relative overflow-hidden transition duration-200 hover:-translate-y-1 hover:shadow-xl hover:shadow-indigo-950/10">
      <Link href={`/items/${item.id}`} className="block">
        <div className="relative aspect-[4/3] overflow-hidden">
          <ItemPhoto item={item} className="h-full w-full transition group-hover:scale-105" />
          {showStatus && (
            <div className="absolute left-2 right-12 top-2">
              <ItemBadge status={item.status} deal={item.deal} />
            </div>
          )}
          <KindMark free={item.free} label={t(item.free ? "item.kindFree" : "item.kindSwap")} className="absolute right-2 top-2" />
        </div>
        <div className="p-3.5">
          <h3 className="line-clamp-1 font-semibold">{item.title}</h3>
          <div className="mt-2 flex items-center justify-between gap-2 text-xs text-stone-500">
            <span className="truncate">📍 {regionLabel(item.city, lang)}</span>
            <span className="shrink-0">{timeAgo(item.createdAt, lang)}</span>
          </div>
        </div>
      </Link>
      {!mine && <HeartButton itemId={item.id} className="absolute right-12 top-2" />}
    </div>
  );
}
