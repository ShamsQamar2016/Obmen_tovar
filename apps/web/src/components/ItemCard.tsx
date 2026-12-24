"use client";

import { districtName, formatPrice, itemText, kindLabel, priceNote, regionLabel, timeAgo, type Item } from "@obmen/shared";
import Link from "next/link";
import { Art } from "@/components/Art";
import { useAuth } from "@/lib/auth";
import { HeartButton } from "@/lib/favorites";
import { plain } from "@/lib/art";
import { useI18n } from "@/lib/i18n";
import { TILT_CLASS, tiltHandlers } from "@/lib/tilt";
import { ItemBadge } from "./ui";

export function ItemPhoto({ item, className = "" }: { item: Item; className?: string }) {
  if (item.photos[0]) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={item.photos[0]} alt={item.title} loading="lazy" decoding="async" className={`object-cover ${className}`} />;
  }
  return (
    <div className={`flex items-center justify-center bg-pad ${className}`}>
      <Art id={item.category} className="h-3/5 w-3/5" />
    </div>
  );
}

/** Эълон тури ёки нархи ёзилган ёрлиқ: алмашув — яшил, сотув — сариқ, ижара — кўк, текин — қизил. */
export function KindTag({ kind, children, className = "" }: { kind: string; children: React.ReactNode; className?: string }) {
  return <span className={`tag display kind-${kind} ${className}`}>{children}</span>;
}

/** «🎁 Текин» белгиси: текинга бериладиган буюм. */
export function FreeBadge({ label, className = "" }: { label: string; className?: string }) {
  return <KindTag kind="free" className={className}>{plain(label)}</KindTag>;
}

export function ItemCard({ item, showStatus = false }: { item: Item; showStatus?: boolean }) {
  const { lang } = useI18n();
  const { user } = useAuth();
  const mine = user?.id === item.owner.id;
  // Эски сервер жавобида kind бўлмаслиги мумкин.
  const price = item.kind ? formatPrice(item, lang) : null;
  const note = price ? priceNote(item, lang) : null;
  const kind = item.free ? "free" : item.kind || "swap";
  return (
    <div
      {...tiltHandlers(6)}
      className={`card group relative overflow-hidden transition-[translate,box-shadow,transform] duration-200 ease-out hover:-translate-y-1 hover:shadow-[0_18px_30px_-16px_rgba(5,60,15,0.45)] active:translate-y-0 ${TILT_CLASS}`}
    >
      <Link href={`/items/${item.id}`} className="block">
        <div className="relative aspect-square overflow-hidden rounded-t-2xl bg-pad sm:aspect-[4/3]">
          <ItemPhoto item={item} className="h-full w-full transition duration-300 group-hover:scale-[1.04]" />
          {showStatus && (
            <div className="absolute left-2 right-12 top-2">
              <ItemBadge status={item.status} deal={item.deal} />
            </div>
          )}
        </div>
        <div className="relative px-3 pb-3 sm:px-3.5 sm:pb-3.5">
          {/* Ёрлиқ расмнинг пастки четига илиниб туради. */}
          <div className="relative -mt-4 mb-2">
            <KindTag kind={kind} className="max-w-full text-[0.95rem] sm:text-[1.05rem]">
              <span className="truncate">{price ?? plain(kindLabel(kind, lang))}</span>
            </KindTag>
          </div>
          <h3 className="line-clamp-2 min-h-[2.5em] text-[15px] font-semibold leading-tight">{itemText(item, user?.id).title}</h3>
          {note && <p className="mt-0.5 text-xs text-stone-600">{note}</p>}
          <div className="mt-2 text-xs leading-snug text-stone-600 sm:flex sm:items-end sm:justify-between sm:gap-2">
            <span className="block truncate">
              {regionLabel(item.city, lang)}
              {item.district ? `, ${districtName(item.city, item.district, lang)}` : ""}
            </span>
            <span className="block shrink-0">{timeAgo(item.createdAt, lang)}</span>
          </div>
        </div>
      </Link>
      {!mine && <HeartButton itemId={item.id} size="small" className="absolute right-1.5 top-1.5" />}
    </div>
  );
}
