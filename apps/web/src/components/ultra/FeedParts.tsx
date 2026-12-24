"use client";

import { CATEGORIES, districtName, formatPrice, itemText, kindLabel, priceNote, regionLabel, timeAgo, type Item, type TKey } from "@obmen/shared";
import Link from "next/link";
import { plain } from "@/lib/art";
import { useAuth } from "@/lib/auth";
import { HeartButton } from "@/lib/favorites";
import { useI18n } from "@/lib/i18n";
import { freeHref, landingHref } from "@/lib/links";
import type { Skin } from "./Shell";

type Kind = "" | "swap" | "sale" | "rent" | "free";

/** Эълон тури: оддий ёзувли бўлимлар. */
export function UltraKinds({ skin, value, onChange }: { skin: Skin; value: string; onChange: (k: Kind) => void }) {
  const { t } = useI18n();
  const tabs: [Kind, TKey][] = [["", "kind.all"], ["swap", "tab.swap"], ["sale", "tab.sale"], ["rent", "tab.rent"], ["free", "tab.free"]];
  return (
    <div role="tablist" className="mt-1.5 flex justify-between">
      {tabs.map(([id, key]) => {
        const on = value === id;
        return (
          <button
            key={id || "all"}
            type="button"
            role="tab"
            aria-selected={on}
            onClick={() => onChange(id)}
            className={`h-11 flex-auto truncate px-1 text-[13.5px] transition-colors min-[400px]:text-[14.5px] sm:text-base ${
              skin === "night"
                ? `!rounded-none border-b-2 ${on ? "border-[var(--u-accent)] text-ink" : "border-transparent text-stone-500 hover:text-ink"}`
                : `rounded-full font-medium ${on ? "bg-ink text-white" : "text-ink/70 hover:text-ink"}`
            }`}
          >
            {plain(t(key))}
          </button>
        );
      })}
    </div>
  );
}

/** Тоифалар: ёнга суриладиган ёзувлар. */
export function UltraCategories({ skin, value, city, onChange, free, onFree }: { skin: Skin; value: string; city: string; onChange: (v: string) => void; free: boolean; onFree: () => void }) {
  const { t } = useI18n();
  const list = ["", ...CATEGORIES.map((c) => c.id as string), "free"];
  return (
    <div className={`u-scroll -mx-4 px-4 lg:mx-0 lg:overflow-visible lg:px-0 ${skin === "night" ? "mb-9 mt-9" : "mb-8 mt-5"}`}>
      <div className={`flex w-max lg:w-auto lg:flex-wrap ${skin === "night" ? "gap-x-7 lg:gap-y-2" : "gap-2"}`}>
        {list.map((id) => {
          const isFree = id === "free";
          const on = isFree ? free : !free && id === value;
          return (
            <a
              key={id || "all"}
              href={isFree ? freeHref(city) : landingHref(id, city)}
              aria-current={on ? "true" : undefined}
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey) return;
                e.preventDefault();
                if (isFree) onFree();
                else onChange(on ? "" : id);
              }}
              className={
                skin === "night"
                  ? `whitespace-nowrap py-1.5 text-[1.35rem] font-light leading-tight transition-colors sm:text-2xl ${on ? "text-ink" : "text-[#6f8589] hover:text-ink"}`
                  : `whitespace-nowrap rounded-full px-4 py-2.5 text-[15px] font-medium transition-colors ${on ? "bg-brand text-white" : "bg-white text-ink hover:bg-pad"}`
              }
            >
              {isFree ? t("free.tile") : id ? t(`cat.${id}` as TKey) : t("home.allCategories")}
            </a>
          );
        })}
      </div>
    </div>
  );
}

export const ultraGrid = (skin: Skin) => (skin === "night" ? "grid grid-cols-2 gap-x-3 gap-y-8 sm:gap-x-5 md:grid-cols-3 lg:grid-cols-4" : "grid grid-cols-2 gap-x-3 gap-y-7 sm:gap-x-5 sm:gap-y-9 md:grid-cols-3 lg:grid-cols-4");

export function UltraCard({ item, skin }: { item: Item; skin: Skin }) {
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const kind = item.free ? "free" : item.kind || "swap";
  const price = item.kind ? formatPrice(item, lang) : null;
  const note = price ? priceNote(item, lang) : null;
  const night = skin === "night";
  return (
    <div className="group relative min-w-0">
      <Link href={`/items/${item.id}`} className="block">
        <div className={`relative overflow-hidden bg-pad ${night ? "aspect-[4/5] rounded-[4px]" : "aspect-square rounded-[22px]"}`}>
          {item.photos[0] ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={item.photos[0]} alt={item.title} loading="lazy" decoding="async" className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.035]" />
          ) : (
            <span className={`flex h-full items-end p-3.5 text-lg leading-tight ${night ? "bg-[linear-gradient(200deg,#0a3b3a,#1b282b_70%)] font-light text-stone-600" : "bg-[linear-gradient(200deg,#a9cfe4,#dfe8ed_75%)] font-medium text-ink/65"}`}>{t(`cat.${item.category}` as TKey)}</span>
          )}
        </div>
        <p className={`mt-3 truncate text-[1.08rem] leading-tight sm:text-xl ${night ? `font-normal ${price ? "text-ink" : "text-[#8fd8ca]"}` : `font-semibold ${price ? "text-ink" : "text-brand"}`}`}>{price ?? plain(kindLabel(kind, lang))}</p>
        <h3 className={`mt-1 line-clamp-2 text-[15px] leading-snug ${night ? "font-light text-stone-700" : "text-ink/90"}`}>{itemText(item, user?.id).title}</h3>
        <p className={`mt-1.5 truncate text-[13px] ${night ? "font-light text-stone-500" : "text-ink/60"}`}>
          {price && (note || (kind === "rent" && plain(kindLabel(kind, lang)))) ? `${note || plain(kindLabel(kind, lang))}, ` : ""}
          {item.district ? districtName(item.city, item.district, lang) : regionLabel(item.city, lang)}, {timeAgo(item.createdAt, lang)}
        </p>
      </Link>
      {user?.id !== item.owner.id && <HeartButton itemId={item.id} size="small" className="absolute right-2 top-2 !h-9 !w-9 !bg-black/25 !text-[#fff] [&_svg]:!h-5 [&_svg]:!w-5" />}
    </div>
  );
}
