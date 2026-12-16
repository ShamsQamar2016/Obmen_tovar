"use client";

import { CATEGORIES, REGIONS, regionLabel, type Item, type Page, type TKey } from "@obmen/shared";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AlertButton } from "@/components/AlertButton";
import { ItemCard } from "@/components/ItemCard";
import { RegionPicker } from "@/components/RegionPicker";
import { SearchSuggest } from "@/components/SearchSuggest";
import { Empty, ErrorBox, Spinner } from "@/components/ui";
import { api } from "@/lib/api";
import { TILT_CLASS, tiltHandlers } from "@/lib/tilt";
import { useI18n } from "@/lib/i18n";
import { freeHref, landingHref } from "@/lib/links";

/** Эълонлар юкланаётганда — карточка шаклидаги «скелет». */
const REGIONS_KEY = "obmen_regions";
const DISTRICTS_KEY = "obmen_districts";

function FeedSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4" aria-hidden>
      {Array.from({ length: 8 }, (_, i) => (
        <div key={i} className="card overflow-hidden">
          <div className="aspect-[4/3] animate-pulse bg-stone-200/70" />
          <div className="space-y-2 p-3.5">
            <div className="h-4 w-3/4 animate-pulse rounded bg-stone-200/80" />
            <div className="h-3 w-1/2 animate-pulse rounded bg-stone-100" />
            <div className="h-3 w-2/3 animate-pulse rounded bg-stone-100" />
          </div>
        </div>
      ))}
    </div>
  );
}

/**
 * Эълонлар тасмаси: қидирув, вилоят, тоифалар ва карточкалар.
 * `initial` — сайт серверида олдиндан олинган биринчи саҳифа (Google ва AI'лар учун HTML'да тайёр туради).
 * `landing` — тоифа/вилоят саҳифасида: тоифа ёки вилоят танланса, ўша саҳифага ўтади.
 * `free` — «Текинга» саҳифасида (/free): фақат текин буюмлар.
 */
export function Feed({
  initial = null,
  category: fixedCategory = "",
  city: fixedCity = "",
  landing = false,
  free: fixedFree = false,
  title,
}: {
  initial?: Page<Item> | null;
  category?: string;
  city?: string;
  landing?: boolean;
  free?: boolean;
  /** Эълонлар рўйхати сарлавҳаси: қидирув ва тоифалардан кейин, эълонлар олдидан чиқади. */
  title?: string;
}) {
  const { t, lang } = useI18n();
  const router = useRouter();
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState(fixedCategory);
  const [cities, setCities] = useState<string[]>(fixedCity ? [fixedCity] : []);
  /** «🎁 Текинга» плиткаси: фақат текин буюмлар. */
  const [free, setFree] = useState(fixedFree);
  /** Битта ҳудуд танланган бўлса — ўша (тоифа саҳифаси ҳаволалари учун). */
  const city = cities.length === 1 ? cities[0] : "";
  const citiesKey = cities.join(",");
  /** Танланган ҳудудлар ичидаги туманлар (бўш бўлса — бутун ҳудуд). */
  const [districts, setDistricts] = useState<string[]>([]);
  const districtsKey = districts.join(",");
  const [items, setItems] = useState<Item[]>(initial?.items ?? []);
  const [cursor, setCursor] = useState<string | null>(initial?.nextCursor ?? null);
  const [loading, setLoading] = useState(!initial);
  const [error, setError] = useState<string | null>(null);
  // Жавоб 4 сониядан кечикса, сервер уйғонаётганини айтамиз.
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!loading) return setSlow(false);
    const timer = setTimeout(() => setSlow(true), 4000);
    return () => clearTimeout(timer);
  }, [loading]);

  async function load(reset: boolean) {
    setLoading(true);
    setError(null);
    try {
      const page = await api.items({ q: query, category, free: free ? "1" : undefined, city: citiesKey || undefined, district: districtsKey || undefined, cursor: reset ? undefined : (cursor ?? undefined) });
      setItems((prev) => (reset ? page.items : [...prev, ...page.items]));
      setCursor(page.nextCursor);
    } catch (e) {
      setError(e instanceof Error ? e.message : t("common.error"));
    } finally {
      setLoading(false);
    }
  }

  // Сервер берган биринчи саҳифа бор бўлса, қайта юкламаймиз (фильтр ўзгармагунча).
  const skipFirst = useRef(!!initial);
  useEffect(() => {
    if (skipFirst.current) {
      skipFirst.current = false;
      return;
    }
    void load(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, category, citiesKey, districtsKey, free]);

  // Ҳавола орқали (?free=1) кирилса — дарров текин буюмлар.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("free") === "1") setFree(true);
  }, []);

  // Бош саҳифада танланган ҳудудлар эслаб қолинади (кейинги киришда ҳам шулар чиқади).
  const saveRegions = !landing && !fixedCity;
  useEffect(() => {
    if (!saveRegions) return;
    const saved = (localStorage.getItem(REGIONS_KEY) ?? "").split(",").filter((r) => (REGIONS as readonly string[]).includes(r));
    if (saved.length) setCities(saved);
    setDistricts((localStorage.getItem(DISTRICTS_KEY) ?? "").split(",").filter(Boolean));
  }, [saveRegions]);

  // Тоифа/вилоят саҳифасида: битта ҳудуд ёки тоифа танланса — ўша саҳифага ўтилади; бир нечта ҳудуд — шу ернинг ўзида филтрланади.
  const pickCategory = (c: string) => {
    setFree(false);
    if (landing && cities.length <= 1) router.push(landingHref(c, city));
    else setCategory(c);
  };
  const pickFree = () => {
    const on = !free;
    // Тоифа/вилоят саҳифасида — «Текинга» саҳифасига (ёки ундан чиқиб, вилоят саҳифасига) ўтилади.
    if (landing && cities.length <= 1) return router.push(on ? freeHref(city) : landingHref("", city));
    setFree(on);
    if (on) setCategory("");
  };
  const pickCities = (next: string[], ds: string[] = []) => {
    // Тоифа/вилоят саҳифасида ҳудуд ўзгарса — ўша саҳифага ўтилади; фақат туман ўзгарса — шу ерда филтрланади.
    if (landing && next.length <= 1 && next.join(",") !== citiesKey) return router.push(free ? freeHref(next[0] ?? "") : landingHref(category, next[0] ?? ""));
    setCities(next);
    setDistricts(ds);
    if (saveRegions) {
      localStorage.setItem(REGIONS_KEY, next.join(","));
      localStorage.setItem(DISTRICTS_KEY, ds.join(","));
    }
  };

  return (
    <>
      <p className="mb-2 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900 ring-1 ring-amber-200/70">{t("alerts.tip")}</p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setQuery(q.trim());
        }}
        className="mb-4 flex flex-col gap-2 rounded-2xl bg-white p-2 shadow-sm ring-1 ring-stone-200 sm:flex-row"
      >
        <SearchSuggest value={q} onChange={setQ} onSubmit={(v) => setQuery(v.trim())} onPickCategory={pickCategory} />
        <RegionPicker value={cities} onChange={pickCities} districts={districts} className="sm:w-60" />
        <button className="btn-primary shrink-0 !px-6">{t("home.search")}</button>
      </form>

      <CategoryTiles value={category} city={city} onChange={pickCategory} free={free} onFree={pickFree} />

      {/* «Текинга» саҳифасида сарлавҳа (h1) юқорида бор — бу ерда такрорламаймиз. */}
      {free && !landing ? (
        <div className="mb-4">
          <h2 className="text-2xl font-bold tracking-tight">{t("free.section")}</h2>
          <p className="mt-1 text-sm text-stone-500">{t("free.sectionHint")}</p>
        </div>
      ) : (
        title && <h2 className="mb-4 text-2xl font-bold tracking-tight">{title}</h2>
      )}

      {error && <ErrorBox message={error} onRetry={() => load(true)} />}
      {/* Қидирув ёки фильтр бор бўлса: «Янгиси чиқса хабар бер». */}
      {!error && !loading && (query || category || free || cities.length > 0) && (
        <AlertButton q={query} category={category} cities={cities} free={free} />
      )}
      {loading && slow && (
        <p className="mb-4 flex rounded-xl bg-emerald-50/70 py-2.5 items-center justify-center gap-2 text-sm text-stone-500" role="status">
          <span className="h-2 w-2 animate-ping rounded-full bg-[#0d9511]" /> {t("home.wakeUp")}
        </p>
      )}
      {!error && !loading && items.length === 0 && (
        <Empty
          title={t("home.nothingFound")}
          text={
            free
              ? t("free.empty")
              : cities.length && !query && !category
              ? t("home.emptyRegion", { region: cities.map((r) => regionLabel(r, lang)).join(", ") })
              : query || category || cities.length
                ? t("home.tryFilters")
                : t("home.beFirst")
          }
          action={<Link href="/items/new" className="btn-primary">{t("nav.addItem")}</Link>}
        />
      )}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
        {items.map((i) => (
          <ItemCard key={i.id} item={i} />
        ))}
      </div>
      {loading && items.length === 0 && !error && <FeedSkeleton />}
      {loading && items.length > 0 && <Spinner />}
      {!loading && cursor && (
        <div className="mt-8 text-center">
          <button className="btn-ghost" onClick={() => load(false)}>{t("home.loadMore")}</button>
        </div>
      )}
    </>
  );
}

/**
 * Тоифалар: катта квадрат плиткалар (белги + ном), «Барчаси» ва «🎁 Текинга» билан. Телефонда икки қатор (7 + 7) бўлиб ёнга сурилади,
 * катта экранда ҳаммаси бир кўринишда туради.
 */
function CategoryTiles({
  value,
  city,
  onChange,
  free,
  onFree,
}: {
  value: string;
  city: string;
  onChange: (v: string) => void;
  free: boolean;
  onFree: () => void;
}) {
  const { t } = useI18n();
  const tiles = [{ id: "", icon: "" }, { id: "free", icon: "🎁" }, ...CATEGORIES];
  return (
    <div className="-mx-4 mb-6 overflow-x-auto px-4 pb-2 [scrollbar-width:none] sm:mx-0 sm:overflow-visible sm:px-0 [&::-webkit-scrollbar]:hidden">
      <div className="grid w-max grid-cols-[repeat(8,78px)] gap-x-2 gap-y-3 sm:w-auto sm:grid-cols-8">
        {tiles.map((c) => {
          const isFree = c.id === "free";
          const active = isFree ? free : !free && c.id === value;
          const label = isFree ? t("free.tile") : c.id ? t(`cat.${c.id}` as TKey) : t("home.allCategories");
          return (
            // Ҳавола (қидирув тизимлари тоифа саҳифаларини топсин), лекин босилганда жойида фильтрлайди.
            <a
              key={c.id || "all"}
              href={isFree ? (active ? landingHref("", city) : freeHref(city)) : landingHref(active ? "" : c.id, city)}
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey) return;
                e.preventDefault();
                if (isFree) onFree();
                else onChange(active ? "" : c.id);
              }}
              aria-current={active ? "true" : undefined}
              className="group flex flex-col items-center gap-1.5 text-center"
            >
              {/* 3D «тугма»: остида қалинлик, босганда ботади; танлангани кўтарилиб, яшил нур билан ажралиб туради. */}
              <span
                {...tiltHandlers(14)}
                className={`flex aspect-square w-full max-w-[76px] items-center justify-center rounded-2xl text-[32px] transition-[translate,scale,box-shadow,background-color,transform] duration-200 ease-out ${TILT_CLASS} ${
                  active
                    ? "-translate-y-1 scale-[1.06] bg-gradient-to-b from-emerald-50 to-emerald-100 shadow-[0_4px_0_#15803d,0_14px_22px_-8px_rgba(22,163,74,0.55)] ring-2 ring-brand group-active:translate-y-0 group-active:shadow-[0_1px_0_#15803d]"
                    : "bg-white shadow-[0_3px_0_#e7e5e4,0_6px_12px_-6px_rgba(0,0,0,0.12)] ring-1 ring-stone-200 group-hover:-translate-y-0.5 group-hover:ring-stone-300 group-active:translate-y-[2px] group-active:scale-95 group-active:shadow-[0_1px_0_#e7e5e4]"
                }`}
              >
                {c.id ? (
                  <span className={`transition-transform duration-200 [transform:translateZ(18px)] ${active ? "scale-115" : "group-hover:scale-110"}`}>{c.icon}</span>
                ) : (
                  <svg viewBox="0 0 24 24" className="h-8 w-8 text-stone-800" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinejoin="round" aria-hidden>
                    <rect x="3.5" y="3.5" width="7" height="7" rx="2" />
                    <rect x="13.5" y="13.5" width="7" height="7" rx="2" />
                    <rect x="3.5" y="13.5" width="7" height="7" rx="2" />
                    <path d="M17 3.5v7M13.5 7h7" strokeLinecap="round" />
                  </svg>
                )}
              </span>
              <span className={`line-clamp-2 text-xs leading-tight sm:text-[13px] ${active ? "font-semibold text-brand" : "font-medium text-stone-700"}`}>
                {label}
              </span>
            </a>
          );
        })}
      </div>
    </div>
  );
}
