import { categoryLabel, timeAgo, type Item } from "@obmen/shared";
import Link from "next/link";
import { ItemBadge } from "./ui";

export function ItemPhoto({ item, className = "" }: { item: Item; className?: string }) {
  if (item.photos[0]) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={item.photos[0]} alt={item.title} className={`object-cover ${className}`} />;
  }
  return (
    <div className={`flex items-center justify-center bg-gradient-to-br from-stone-100 to-stone-200 text-5xl ${className}`}>
      {categoryLabel(item.category).split(" ")[0]}
    </div>
  );
}

export function ItemCard({ item, showStatus = false }: { item: Item; showStatus?: boolean }) {
  return (
    <Link href={`/items/${item.id}`} className="card group overflow-hidden transition hover:-translate-y-0.5 hover:shadow-lg">
      <div className="relative aspect-[4/3] overflow-hidden">
        <ItemPhoto item={item} className="h-full w-full transition group-hover:scale-105" />
        {showStatus && (
          <div className="absolute left-2 top-2">
            <ItemBadge status={item.status} />
          </div>
        )}
      </div>
      <div className="p-3.5">
        <h3 className="line-clamp-1 font-semibold">{item.title}</h3>
        {item.wants && (
          <p className="mt-1 line-clamp-1 text-sm text-stone-600">
            <span className="text-brand">⇄</span> {item.wants}
          </p>
        )}
        <div className="mt-2 flex items-center justify-between text-xs text-stone-500">
          <span>📍 {item.city}</span>
          <span>{timeAgo(item.createdAt)}</span>
        </div>
      </div>
    </Link>
  );
}

/** Таклифлар ва занжирда ишлатиладиган кичик буюм кўриниши. */
export function MiniItem({ item, caption }: { item: Item; caption?: string }) {
  return (
    <Link href={`/items/${item.id}`} className="flex min-w-0 items-center gap-3">
      <ItemPhoto item={item} className="h-14 w-14 shrink-0 rounded-xl" />
      <div className="min-w-0">
        {caption && <div className="text-xs text-stone-500">{caption}</div>}
        <div className="truncate font-medium">{item.title}</div>
      </div>
    </Link>
  );
}
