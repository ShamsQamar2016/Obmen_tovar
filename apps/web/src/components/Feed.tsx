"use client";

import { CATEGORIES, CURRENCIES, ITEM_SORTS, REGIONS, regionLabel, type Currency, type Item, type ItemSort, type Page, type TKey } from "@obmen/shared";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AlertButton } from "@/components/AlertButton";
import { ItemCard } from "@/components/ItemCard";
import { RegionPicker } from "@/components/RegionPicker";
import { SearchSuggest } from "@/components/SearchSuggest";
import { Empty, ErrorBox, Spinner } from "@/components/ui";
import { api } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { freeHref, landingHref } from "@/lib/links";
import { plain, TILES } from "@/lib/art";

const GRID = "grid grid-cols-2 gap-x-3 gap-y-7 sm:gap-x-5 sm:gap-y-9 md:grid-cols-3 lg:grid-cols-4";

/** Эълонлар юкланаётганда — карточка шаклидаги «скелет». */
const REGIONS_KEY = "obmen_regions";
const DISTRICTS_KEY = "obmen_districts";

function FeedSkeleton() {
  return (
    <div className={GRID} aria-hidden>
      {Array.from({ length: 8 }, (_, i) => (
        <div key={i}>
          <div className="aspect-square animate-pulse rounded-[22px] bg-pad" />
          <div className="space-y-2 py-3">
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
  kind: fixedKind = "",
  title,
}: {
  initial?: Page<Item> | null;
  category?: string;
  city?: string;
  landing?: boolean;
  free?: boolean;
  /** «Сотув» ёки «Ижара» саҳифасида (/sale, /rent): фақат шу турдаги эълонлар. */
  kind?: "" | "sale" | "rent";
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
  /** Эълон тури тугмалари: алмашув, сотув, ижара (текин — free орқали). */
  const [kind, setKind] = useState<"" | "swap" | "sale" | "rent">(fixedKind);
  const priced = kind === "sale" || kind === "rent";
  // Нарх филтри ва тартиб (фақат сотув ва ижарада кўринади).
  const [priceMin, setPriceMin] = useState("");
  const [priceMax, setPriceMax] = useState("");
  const [currency, setCurrency] = useState<Currency>("UZS");
  const [sort, setSort] = useState<ItemSort>("new");
  /** Филтр «Қўллаш» босилгандагина ишлайди (ҳар ҳарфда сўров кетмасин). */
  const [priceKey, setPriceKey] = useState("");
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
      const [pMin, pMax] = priceKey ? priceKey.split("-") : ["", ""];
      const page = await api.items({
        q: query,
        category,
        free: free ? "1" : undefined,
        kind: !free && kind ? kind : undefined,
        priceMin: priced && pMin ? pMin : undefined,
        priceMax: priced && pMax ? pMax : undefined,
        currency: priced && (pMin || pMax || sort !== "new") ? currency : undefined,
        sort: priced && sort !== "new" ? sort : undefined,
        city: citiesKey || undefined,
        district: districtsKey || undefined,
        cursor: reset ? undefined : (cursor ?? undefined),
      });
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
  }, [query, category, citiesKey, districtsKey, free, kind, priceKey, sort, currency]);

  // Ҳавола орқали (?free=1, ?kind=sale) кирилса — дарров шу бўлим.
  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    if (sp.get("free") === "1") setFree(true);
    const k = sp.get("kind");
    if (k === "swap" || k === "sale" || k === "rent") setKind(k);
  }, []);

  const pickKind = (k: "" | "swap" | "sale" | "rent" | "free") => {
    if (k === "free") {
      setKind("");
      if (!free) pickFree();
      return;
    }
    if (free) setFree(false);
    setKind(k);
    if (k !== "sale" && k !== "rent") {
      setPriceKey("");
      setSort("new");
    }
  };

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
      {/* Қидирув панели: бош саҳифада ва тоифа саҳифаларида яшил тасманинг пастки четига чиқиб туради. */}
      <div className="relative z-20 rounded-[26px] bg-white p-2 shadow-[0_24px_50px_-28px_rgb(20_60_90/.55)]">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setQuery(q.trim());
          }}
          className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 sm:grid-cols-[minmax(0,1fr)_15rem_auto]"
        >
          <SearchSuggest value={q} onChange={setQ} onSubmit={(v) => setQuery(v.trim())} onPickCategory={pickCategory} className="min-w-0" />
          <button className="btn-primary h-12 w-14 shrink-0 !rounded-[18px] !bg-brand !px-0 hover:!bg-brand-dark sm:order-3 sm:w-auto sm:!px-7" aria-label={t("home.search")}>
            <svg viewBox="0 0 24 24" className="h-6 w-6 sm:hidden" fill="none" stroke="currentColor" strokeWidth={2.8} strokeLinecap="round" aria-hidden>
              <circle cx="10.5" cy="10.5" r="6.5" />
              <path d="m20 20-4.6-4.6" />
            </svg>
            <span className="hidden sm:inline">{t("home.search")}</span>
          </button>
          <RegionPicker value={cities} onChange={pickCities} districts={districts} className="col-span-2 sm:order-2 sm:col-span-1" />
        </form>
        <KindTabs value={free ? "free" : kind} onChange={pickKind} />
      </div>

      <CategoryTiles value={category} city={city} onChange={pickCategory} free={free} onFree={pickFree} />

      {priced && !free && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const clean = (s: string) => s.replace(/\D/g, "");
            setPriceKey(clean(priceMin) || clean(priceMax) ? `${clean(priceMin)}-${clean(priceMax)}` : "");
          }}
          className="card mb-5 flex flex-wrap items-end gap-2 p-3"
        >
          <div className="flex w-full min-w-0 items-end gap-2 sm:w-auto">
            <label className="block min-w-0 flex-1">
              <span className="mb-1 block text-xs font-medium text-stone-500">{t("filter.price")}, {t("filter.priceFrom")}</span>
              <input className="input !py-2 sm:!w-32" inputMode="numeric" value={priceMin} onChange={(e) => setPriceMin(e.target.value)} placeholder="0" />
            </label>
            <label className="block min-w-0 flex-1">
              <span className="mb-1 block text-xs font-medium text-stone-500">{t("filter.priceTo")}</span>
              <input className="input !py-2 sm:!w-32" inputMode="numeric" value={priceMax} onChange={(e) => setPriceMax(e.target.value)} placeholder="∞" />
            </label>
            <select className="input !w-auto shrink-0 !px-2.5 !py-2" value={currency} onChange={(e) => setCurrency(e.target.value as Currency)} aria-label={t("form.currency")}>
              {CURRENCIES.map((c) => (
                <option key={c} value={c}>{c === "USD" ? "$" : t("form.currencyUZS")}</option>
              ))}
            </select>
            <button className="btn-ghost shrink-0 !px-3.5 !py-2">OK</button>
          </div>
          <label className="block sm:ml-auto">
            <span className="mb-1 block text-xs font-medium text-stone-500">{t("filter.sort")}</span>
            <select className="input !w-auto !py-2" value={sort} onChange={(e) => setSort(e.target.value as ItemSort)}>
              {ITEM_SORTS.map((s) => (
                <option key={s} value={s}>{t(`sort.${s}` as TKey)}</option>
              ))}
            </select>
          </label>
        </form>
      )}

      {/* «Текинга», «Сотув», «Ижара» саҳифаларида сарлавҳа (h1) юқорида бор — бу ерда такрорламаймиз. */}
      {free && !landing ? (
        <div className="mb-4">
          <h2 className="display text-[1.75rem] sm:text-4xl">{t("free.section")}</h2>
          <p className="mt-1 text-sm text-stone-500">{t("free.sectionHint")}</p>
        </div>
      ) : priced && !landing ? (
        <div className="mb-4">
          <h2 className="display text-[1.75rem] sm:text-4xl">{t(kind === "rent" ? "rent.section" : "sale.section")}</h2>
          <p className="mt-1 text-sm text-stone-500">{t(kind === "rent" ? "rent.sectionHint" : "sale.sectionHint")}</p>
        </div>
      ) : (
        title && <h2 className="display mb-4 text-[1.75rem] sm:text-4xl">{title}</h2>
      )}

      {error && <ErrorBox message={error} onRetry={() => load(true)} />}
      {/* Қидирув ёки фильтр бор бўлса: «Янгиси чиқса хабар бер». */}
      {!error && !loading && (query || category || free || kind || cities.length > 0) && (
        <AlertButton q={query} category={category} cities={cities} free={free} kind={free ? "" : kind} />
      )}
      {loading && slow && (
        <p className="mb-4 flex rounded-2xl bg-white py-2.5 items-center justify-center gap-2 text-sm text-stone-500" role="status">
          <span className="h-2 w-2 animate-ping rounded-full bg-brand" /> {t("home.wakeUp")}
        </p>
      )}
      {!error && !loading && items.length === 0 && (
        <Empty
          title={t("home.nothingFound")}
          text={
            free
              ? t("free.empty")
              : priced && !query && !category && !priceKey
              ? t(kind === "rent" ? "rent.empty" : "sale.empty")
              : cities.length && !query && !category
              ? t("home.emptyRegion", { region: cities.map((r) => regionLabel(r, lang)).join(", ") })
              : query || category || cities.length
                ? t("home.tryFilters")
                : t("home.beFirst")
          }
          action={<Link href={priced ? `/items/new?kind=${kind}` : "/items/new"} className="btn-primary">{t("nav.addItem")}</Link>}
        />
      )}
      <div className={GRID}>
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

/** Эълон тури бўйича бўлимлар: барчаси, алмашув, сотув, ижара, текин. */
function KindTabs({ value, onChange }: { value: string; onChange: (k: "" | "swap" | "sale" | "rent" | "free") => void }) {
  const { t } = useI18n();
  const tabs = [
    { id: "", label: t("kind.all") },
    { id: "swap", label: t("tab.swap") },
    { id: "sale", label: t("tab.sale") },
    { id: "rent", label: t("tab.rent") },
    { id: "free", label: t("tab.free") },
  ] as const;
  return (
    <div role="tablist" className="mt-1.5 flex justify-between sm:gap-1">
      {tabs.map((tab) => (
        <button
          key={tab.id || "all"}
          type="button"
          role="tab"
          aria-selected={value === tab.id}
          onClick={() => onChange(tab.id)}
          className={`h-11 min-w-0 flex-auto truncate rounded-full px-1.5 text-[13.5px] font-medium transition-colors min-[400px]:text-[14.5px] sm:flex-1 sm:text-base ${
            value === tab.id ? "bg-pad text-ink" : "text-ink/70 hover:text-ink"
          }`}
        >
          {plain(tab.label)}
        </button>
      ))}
    </div>
  );
}

/**
 * Тоифалар: жилоланган пўлат тугмалар, ҳар бирининг устида ўша тоифанинг буюми турибди (расмлар Blender'да чизилган).
 * Телефонда икки қатор бўлиб ёнга сурилади, катта экранда ҳаммаси бир кўринишда туради.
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
  const rail = useRef<HTMLDivElement>(null);
  // Тоифа саҳифаси очилганда танланган тугма кўриниб турсин.
  useEffect(() => {
    const on = rail.current?.querySelector<HTMLElement>('[aria-current="true"]');
    if (on && rail.current) rail.current.scrollLeft = on.offsetLeft - (rail.current.clientWidth - on.offsetWidth) / 2;
  }, []);
  const tiles = ["", "free", ...CATEGORIES.map((c) => c.id as string)];
  return (
    <div ref={rail} className="no-bar relative -mx-4 mb-9 mt-5 overflow-x-auto px-4 py-1.5 lg:mx-0 lg:overflow-visible lg:px-0">
      <div className="grid w-max grid-flow-col grid-rows-2 gap-2.5 lg:w-auto lg:grid-flow-row lg:grid-cols-8 lg:grid-rows-none lg:gap-3.5">
        {tiles.map((id, i) => {
          const isFree = id === "free";
          const active = isFree ? free : !free && id === value;
          const label = isFree ? t("free.tile") : id ? t(`cat.${id}` as TKey) : t("home.allCategories");
          return (
            // Ҳавола (қидирув тизимлари тоифа саҳифаларини топсин), лекин босилганда жойида фильтрлайди.
            <a
              key={id || "all"}
              href={isFree ? (active ? landingHref("", city) : freeHref(city)) : landingHref(active ? "" : id, city)}
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey) return;
                e.preventDefault();
                if (isFree) onFree();
                else onChange(active ? "" : id);
              }}
              aria-current={active ? "true" : undefined}
              className="steel aspect-[4/5] w-[112px] lg:w-auto"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={TILES[id || "all"]} alt="" width={320} height={400} loading={i < 8 ? "eager" : "lazy"} decoding="async" draggable={false} className="h-full w-full object-cover" />
              <span className="absolute inset-x-0 bottom-0 flex min-h-[34%] items-end bg-[linear-gradient(0deg,rgb(238_243_246/.92)_30%,transparent)] px-2.5 pb-2.5 text-[13px] font-semibold leading-[1.15] sm:text-sm">
                <span className="line-clamp-2">{label}</span>
              </span>
            </a>
          );
        })}
      </div>
    </div>
  );
}
