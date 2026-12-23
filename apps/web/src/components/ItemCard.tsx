"use client";

import { categoryIcon, districtName, formatPrice, itemText, kindLabel, priceNote, regionLabel, timeAgo, type Item } from "@obmen/shared";
import Link from "next/link";
import { BrandMark } from "@/components/BrandMark";
import { useAuth } from "@/lib/auth";
import { HeartButton } from "@/lib/favorites";
import { useI18n } from "@/lib/i18n";
import { TILT_CLASS, tiltHandlers } from "@/lib/tilt";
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

/** Расмнинг пастки чап бурчагидаги кичик, оч белги: 🎁 — текин, 💰 — сотув, 🔑 — ижара, скрепка — алмашиш учун. */
export function KindMark({ free, kind, label, className = "" }: { free: boolean; kind?: string; label: string; className?: string }) {
  if (kind === "sale" || kind === "rent") {
    return (
      <span title={label} aria-label={label} className={`flex h-6 w-6 items-center justify-center rounded-[7px] bg-white/85 text-[13px] opacity-90 ${className}`}>
        {kind === "sale" ? "💰" : "🔑"}
      </span>
    );
  }
  return free ? (
    <span title={label} aria-label={label} className={`flex h-6 w-6 items-center justify-center rounded-[7px] bg-white/85 text-[13px] opacity-90 ${className}`}>🎁</span>
  ) : (
    <span title={label} aria-label={label} className={`flex h-6 w-6 overflow-hidden rounded-[7px] opacity-85 ${className}`}>
      <BrandMark size={24} />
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
  // Эски сервер жавобида kind бўлмаслиги мумкин.
  const price = item.kind ? formatPrice(item, lang) : null;
  const note = price ? priceNote(item, lang) : null;
  return (
    <div
      {...tiltHandlers(6)}
      className={`card group relative overflow-hidden transition-[translate,scale,box-shadow,transform] duration-200 ease-out hover:-translate-y-1 hover:shadow-xl hover:shadow-indigo-950/10 active:scale-[0.98] ${TILT_CLASS}`}
    >
      <Link href={`/items/${item.id}`} className="block">
        <div className="relative aspect-[4/3] overflow-hidden">
          <ItemPhoto item={item} className="h-full w-full transition group-hover:scale-105" />
          {showStatus && (
            <div className="absolute left-2 right-12 top-2">
              <ItemBadge status={item.status} deal={item.deal} />
            </div>
          )}
          <KindMark
            free={item.free}
            kind={item.kind}
            label={item.kind === "sale" || item.kind === "rent" ? kindLabel(item.kind, lang) : t(item.free ? "item.kindFree" : "item.kindSwap")}
            className="absolute bottom-1.5 left-1.5"
          />
        </div>
        <div className="p-3.5">
          <h3 className="line-clamp-1 font-semibold">{itemText(item, user?.id).title}</h3>
          {price && (
            <p className="mt-1 line-clamp-1 text-[15px] font-bold text-stone-900">
              {price}
              {note && <span className="ml-1.5 text-xs font-normal text-stone-500">{note}</span>}
            </p>
          )}
          <div className="mt-2 flex items-center justify-between gap-2 text-xs text-stone-500">
            <span className="truncate">📍 {regionLabel(item.city, lang)}
              {item.district ? `, ${districtName(item.city, item.district, lang)}` : ""}
            </span>
            <span className="shrink-0">{timeAgo(item.createdAt, lang)}</span>
          </div>
        </div>
      </Link>
      {!mine && <HeartButton itemId={item.id} size="small" className="absolute right-1.5 top-1.5" />}
    </div>
  );
}
