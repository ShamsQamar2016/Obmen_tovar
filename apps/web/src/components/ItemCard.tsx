"use client";

import { THUMB, districtName, formatPrice, itemText, kindLabel, priceNote, regionLabel, thumb, timeAgo, type Item } from "@obmen/shared";
import Link from "next/link";
import { Art } from "@/components/Art";
import { useAuth } from "@/lib/auth";
import { HeartButton } from "@/lib/favorites";
import { plain } from "@/lib/art";
import { useI18n } from "@/lib/i18n";
import { ItemBadge } from "./ui";

/** Эълоннинг биринчи расми, кичрайтирилган ҳолда; `small` майда белгилар (100px гача) учун. */
export function ItemPhoto({ item, small = false, className = "" }: { item: Item; small?: boolean; className?: string }) {
  if (item.photos[0]) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={thumb(item.photos[0], small ? THUMB.small : THUMB.card)} alt={item.tr?.title ?? item.title} loading="lazy" decoding="async" className={`object-cover ${className}`} />;
  }
  return (
    <div className={`overflow-hidden bg-pad ${className}`}>
      <Art id={item.category} className="h-full w-full" />
    </div>
  );
}

/** Эълон тури ёки нархи ёзилган ёрлиқ. */
export function KindTag({ kind, children, className = "" }: { kind: string; children: React.ReactNode; className?: string }) {
  return <span className={`tag kind-${kind} ${className}`}>{children}</span>;
}

/** «Текин» белгиси: текинга бериладиган буюм. */
export function FreeBadge({ label, className = "" }: { label: string; className?: string }) {
  return <KindTag kind="free" className={className}>{plain(label)}</KindTag>;
}

/** Эълон: катта расм, остида нархи (ёки тури), номи ва жойи. */
export function ItemCard({ item, showStatus = false }: { item: Item; showStatus?: boolean }) {
  const { lang } = useI18n();
  const { user } = useAuth();
  const mine = user?.id === item.owner.id;
  // Эски сервер жавобида kind бўлмаслиги мумкин.
  const price = item.kind ? formatPrice(item, lang) : null;
  const note = price ? priceNote(item, lang) : null;
  const kind = item.free ? "free" : item.kind || "swap";
  const kindText = plain(kindLabel(kind, lang));
  return (
    <div className="group relative min-w-0">
      <Link href={`/items/${item.id}`} className="block">
        <div className="relative aspect-square overflow-hidden rounded-[22px] bg-pad">
          <ItemPhoto item={item} className="h-full w-full transition-transform duration-700 ease-out group-hover:scale-[1.035]" />
          {showStatus && (
            <div className="absolute left-2 right-12 top-2">
              <ItemBadge status={item.status} deal={item.deal} />
            </div>
          )}
        </div>
        <p className={`kind-${kind} mt-3 truncate text-[1.08rem] font-semibold leading-tight text-(--tag) sm:text-xl`}>{price ?? kindText}</p>
        <h3 className="mt-1 line-clamp-2 text-[15px] leading-snug text-ink/90">{itemText(item, user?.id).title}</h3>
        <p className="mt-1.5 truncate text-[13px] text-ink/65">
          {note ? `${note}, ` : ""}
          {item.district ? districtName(item.city, item.district, lang) : regionLabel(item.city, lang)}, {timeAgo(item.createdAt, lang)}
        </p>
      </Link>
      {!mine && <HeartButton itemId={item.id} size="small" className="absolute right-2 top-2" />}
    </div>
  );
}
