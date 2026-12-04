"use client";

import { categoryIcon, regionLabel, timeAgo, type Item } from "@obmen/shared";
import Link from "next/link";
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

export function ItemCard({ item, showStatus = false }: { item: Item; showStatus?: boolean }) {
  const { lang } = useI18n();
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
        <div className="mt-2 flex items-center justify-between gap-2 text-xs text-stone-500">
          <span className="truncate">📍 {regionLabel(item.city, lang)}</span>
          <span className="shrink-0">{timeAgo(item.createdAt, lang)}</span>
        </div>
      </div>
    </Link>
  );
}
