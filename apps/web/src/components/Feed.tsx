"use client";

import { CATEGORIES, CURRENCIES, ITEM_SORTS, REGIONS, regionLabel, type Currency, type Item, type ItemKind, type ItemSort, type TKey } from "@obmen/shared";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AlertButton } from "@/components/AlertButton";
import { ItemCard } from "@/components/ItemCard";
import { RegionPicker } from "@/components/RegionPicker";
import { SearchSuggest } from "@/components/SearchSuggest";
import { Empty, ErrorBox, Spinner } from "@/components/ui";
import { api } from "@/lib/api";
import { feedHref, feedKey, feedParams, homeFeedHref, isPriced, parseFeed, type FeedBase, type FeedFilters } from "@/lib/feed";
import type { InitialFeed } from "@/lib/feed-server";
import { useI18n } from "@/lib/i18n";
import { plain, TILES } from "@/lib/art";

const GRID = "grid grid-cols-2 gap-x-3 gap-y-7 sm:gap-x-5 sm:gap-y-9 md:grid-cols-3 lg:grid-cols-4";

const REGIONS_KEY = "obmen_regions";
const DISTRICTS_KEY = "obmen_districts";
/** Бош саҳифада охирги танланган ҳудудлар: «орқага» қайтганда дарров шулар билан очилсин. */
let homeRegions: { cities: string[]; districts: string[] } = { cities: [], districts: [] };

interface List {
  key: string;
  items: Item[];
  cursor: string | null;
}

/**
 * Яқинда кўрилган рўйхатлар («яна кўрсатиш» билан очилганлари ҳам): эълонни очиб «орқага» қайтганда
 * рўйхат ўша ҳолида, ўша жойида чиқади. Ҳавола орқали кирилганда ишлатилмайди — янги эълонлар кўринсин.
 */
const seen = new Map<string, List & { at: number }>();
const SEEN_MAX = 8;
const SEEN_MS = 10 * 60_000;
let backAt = 0;
if (typeof window !== "undefined") window.addEventListener("popstate", () => (backAt = Date.now()));

function seenOnBack(key: string): List | null {
  const hit = Date.now() - backAt < 3000 ? seen.get(key) : undefined;
  return hit && Date.now() - hit.at < SEEN_MS ? hit : null;
}

/** Эълонлар юкланаётганда — карточка шаклидаги «скелет». */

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
 * Эълонлар тасмаси: қидирув, вилоят, тоифалар ва карточкалар. Танлов саҳифа манзилида туради (lib/feed.ts).
 * `initial` — сайт серверида олдиндан олинган биринчи саҳифа (Google ва AI'лар учун HTML'да тайёр туради).
 * `base` — саҳифанинг ўзи белгилаган танлов: /c/books — тоифа, /free — тур, /c/all/samarkand — ҳудуд.
 * `landing` — алоҳида саҳифаларда: танлов бошқа саҳифага тўғри келса, ўшанга ўтилади; бош саҳифада ҳаммаси жойида.
 */
export function Feed({
  initial = null,
  base = {},
  landing = false,
  title,
}: {
  initial?: InitialFeed | null;
  base?: FeedBase;
  landing?: boolean;
  /** Эълонлар рўйхати сарлавҳаси: қидирув ва тоифалардан кейин, эълонлар олдидан чиқади. */
  title?: string;
}) {
  const { t, lang } = useI18n();
  const router = useRouter();
  const params = useSearchParams();
  const fromUrl = parseFeed(params, base);
  // Бош саҳифада танланган ҳудудлар браузерда эслаб қолинади (кейинги киришда ҳам шулар чиқади).
  const [regions, setRegions] = useState(homeRegions);
  const f: FeedFilters = landing ? fromUrl : { ...fromUrl, ...regions };
  const { q: query, category, kind, cities, districts, price, currency, sort } = f;
  const free = kind === "free";
  const priced = isPriced(kind);

  // Майдонларда ёзилаётган (ҳали қўлланмаган) матн ва нарх.
  const [q, setQ] = useState(query);
  const [priceMin, setPriceMin] = useState("");
  const [priceMax, setPriceMax] = useState("");
  useEffect(() => {
    const [min = "", max = ""] = price.split("-");
    setPriceMin(min);
    setPriceMax(max);
  }, [price]);
  // Манзил ташқаридан ўзгарса (масалан, логотип босилса) қидирув майдони ҳам мослашади.
  const ownQuery = useRef(query);
  useEffect(() => {
    if (query !== ownQuery.current) setQ(query);
    ownQuery.current = query;
  }, [query]);

  // Тил ҳам калитда: тил алмашса, номлар янги тилда қайта олинади.
  const key = feedKey(f, lang);
  const [list, setList] = useState<List | null>(
    () => seenOnBack(key) ?? (initial?.key === key ? { key, items: initial.page.items, cursor: initial.page.nextCursor } : null),
  );
  const items = list?.items ?? [];
  const cursor = list?.key === key ? list.cursor : null;
  const [loading, setLoading] = useState(!list);
  const [error, setError] = useState<string | null>(null);
  // Жавоб 4 сониядан кечикса, сервер уйғонаётганини айтамиз.
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!loading) return setSlow(false);
    const timer = setTimeout(() => setSlow(true), 4000);
    return () => clearTimeout(timer);
  }, [loading]);

  /** Охирги сўров рақами: кечиккан эски жавоб янги рўйхатни босиб кетмасин. */
  const request = useRef(0);
  async function load(reset: boolean) {
    const id = ++request.current;
    setLoading(true);
    setError(null);
    try {
      const page = await api.items({ ...feedParams(f), cursor: reset ? undefined : (cursor ?? undefined) });
      if (id !== request.current) return;
      setList((prev) => ({ key, items: reset ? page.items : [...(prev?.items ?? []), ...page.items], cursor: page.nextCursor }));
    } catch (e) {
      if (id === request.current) setError(e instanceof Error ? e.message : t("common.error"));
    } finally {
      if (id === request.current) setLoading(false);
    }
  }

  // Шу танлов учун рўйхат тайёр бўлса (сервер берган ёки эслаб қолинган), қайта юкламаймиз.
  useEffect(() => {
    if (list?.key === key) {
      request.current++;
      setLoading(false);
      setError(null);
    } else void load(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  useEffect(() => {
    if (!list) return;
    seen.delete(list.key);
    seen.set(list.key, { ...list, at: Date.now() });
    if (seen.size > SEEN_MAX) seen.delete(seen.keys().next().value!);
  }, [list]);

  const saveRegions = (next: { cities: string[]; districts: string[] }) => {
    homeRegions = next;
    setRegions(next);
  };
  useEffect(() => {
    if (landing) return;
    const read = (name: string) => (localStorage.getItem(name) ?? "").split(",").filter(Boolean);
    const saved = { cities: read(REGIONS_KEY).filter((r) => (REGIONS as readonly string[]).includes(r)), districts: read(DISTRICTS_KEY) };
    if (JSON.stringify(saved) !== JSON.stringify(homeRegions)) saveRegions(saved);
  }, [landing]);

  /** Танловни ўзгартиради. Кетма-кет ўзгаришлар бир-бирини йўқотмасин учун энг охирги танловдан бошланади. */
  const latest = useRef(f);
  latest.current = f;
  const apply = (change: Partial<FeedFilters>) => {
    const next = { ...latest.current, ...change };
    latest.current = next;
    ownQuery.current = next.q;
    if (!landing && change.cities) {
      saveRegions({ cities: next.cities, districts: next.districts });
      localStorage.setItem(REGIONS_KEY, next.cities.join(","));
      localStorage.setItem(DISTRICTS_KEY, next.districts.join(","));
    }
    const href = landing ? feedHref(next, base.city) : homeFeedHref(next);
    const { pathname, search } = window.location;
    if (href.split("?")[0] !== pathname) router.push(href);
    else if (href !== pathname + search) window.history.replaceState(null, "", href);
  };

  const pickCategory = (c: string) => apply({ category: c });
  // «Ҳаммаси» плиткаси: тоифа ҳам, «Текинга» ҳам олиб ташланади.
  const pickAll = () => apply({ category: "", ...(free ? { kind: "" } : {}) });
  const pickFree = () => apply({ kind: free ? "" : "free" });

  return (
    <>
      {/* Қидирув панели: бош саҳифада ва тоифа саҳифаларида яшил тасманинг пастки четига чиқиб туради. */}
      <div className="relative z-20 rounded-[26px] bg-white p-2 shadow-[0_24px_50px_-28px_rgb(20_60_90/.55)]">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            apply({ q: q.trim() });
          }}
          className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 sm:grid-cols-[minmax(0,1fr)_15rem_auto]"
        >
          <SearchSuggest value={q} onChange={setQ} onSubmit={(v) => apply({ q: v.trim() })} onPickCategory={pickCategory} className="min-w-0" />
          <button className="btn-primary h-12 w-14 shrink-0 !rounded-[18px] !bg-brand !px-0 hover:!bg-brand-dark sm:order-3 sm:w-auto sm:!px-7" aria-label={t("home.search")}>
            <svg viewBox="0 0 24 24" className="h-6 w-6 sm:hidden" fill="none" stroke="currentColor" strokeWidth={2.8} strokeLinecap="round" aria-hidden>
              <circle cx="10.5" cy="10.5" r="6.5" />
              <path d="m20 20-4.6-4.6" />
            </svg>
            <span className="hidden sm:inline">{t("home.search")}</span>
          </button>
          <RegionPicker value={cities} onChange={(next, ds = []) => apply({ cities: next, districts: ds })} districts={districts} className="col-span-2 sm:order-2 sm:col-span-1" />
        </form>
        <KindTabs value={kind} onChange={(k) => apply({ kind: k })} />
      </div>

      <CategoryTiles filters={f} onChange={pickCategory} onAll={pickAll} onFree={pickFree} />

      {priced && !free && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const clean = (s: string) => s.replace(/\D/g, "").slice(0, 12);
            apply({ price: clean(priceMin) || clean(priceMax) ? `${clean(priceMin)}-${clean(priceMax)}` : "" });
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
            <select className="input !w-auto shrink-0 !px-2.5 !py-2" value={currency} onChange={(e) => apply({ currency: e.target.value as Currency })} aria-label={t("form.currency")}>
              {CURRENCIES.map((c) => (
                <option key={c} value={c}>{c === "USD" ? "$" : t("form.currencyUZS")}</option>
              ))}
            </select>
            <button className="btn-ghost shrink-0 !px-3.5 !py-2">OK</button>
          </div>
          <label className="block sm:ml-auto">
            <span className="mb-1 block text-xs font-medium text-stone-500">{t("filter.sort")}</span>
            <select className="input !w-auto !py-2" value={sort} onChange={(e) => apply({ sort: e.target.value as ItemSort })}>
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
        <AlertButton q={query} category={category} cities={cities} free={free} kind={kind === "free" ? "" : kind} />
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
            free && !query && !category && !cities.length
              ? t("free.empty")
              : priced && !query && !category && !price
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
function KindTabs({ value, onChange }: { value: string; onChange: (k: "" | ItemKind) => void }) {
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
  filters,
  onChange,
  onAll,
  onFree,
}: {
  filters: FeedFilters;
  onChange: (v: string) => void;
  onAll: () => void;
  onFree: () => void;
}) {
  const { t } = useI18n();
  const rail = useRef<HTMLDivElement>(null);
  // Тоифа саҳифаси очилганда танланган тугма кўриниб турсин.
  useEffect(() => {
    const on = [...(rail.current?.querySelectorAll<HTMLElement>('[aria-current="true"]') ?? [])].at(-1);
    if (on && rail.current) rail.current.scrollLeft = on.offsetLeft - (rail.current.clientWidth - on.offsetWidth) / 2;
  }, []);
  const { category, kind } = filters;
  const free = kind === "free";
  const tiles = ["", "free", ...CATEGORIES.map((c) => c.id as string)];
  return (
    <div ref={rail} className="no-bar relative -mx-4 mb-9 mt-5 overflow-x-auto px-4 py-1.5 lg:mx-0 lg:overflow-visible lg:px-0">
      <div className="grid w-max grid-flow-col grid-rows-2 gap-2.5 lg:w-auto lg:grid-flow-row lg:grid-cols-8 lg:grid-rows-none lg:gap-3.5">
        {tiles.map((id, i) => {
          const isFree = id === "free";
          const active = isFree ? free : id ? id === category : !category && !free;
          // Ҳавола ҳозирги танловни сақлайди: «Текин» бўлимида «Китоблар» — текин китоблар.
          const picked: Partial<FeedFilters> = isFree ? { kind: free ? "" : "free" } : id ? { category: active ? "" : id } : { category: "", ...(free ? { kind: "" } : {}) };
          const label = isFree ? t("free.tile") : id ? t(`cat.${id}` as TKey) : t("home.allCategories");
          return (
            // Ҳавола (қидирув тизимлари тоифа саҳифаларини топсин), лекин босилганда жойида фильтрлайди.
            <a
              key={id || "all"}
              href={feedHref({ ...filters, q: "", ...picked })}
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey) return;
                e.preventDefault();
                if (isFree) onFree();
                else if (id) onChange(active ? "" : id);
                else onAll();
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

/** Саҳифа пастидаги тоифа ва вилоят ҳаволалари: танланган турни (текин, сотув, ижара) йўқотмайди. */
export function FeedLink({ category, city, kind, className, children }: { category: string; city: string; kind: "" | ItemKind; className?: string; children: React.ReactNode }) {
  const now = parseFeed(useSearchParams(), { kind });
  return (
    <Link href={feedHref({ ...now, q: "", price: "", sort: "new", currency: "UZS", category, cities: city ? [city] : [], districts: [] })} className={className}>
      {children}
    </Link>
  );
}
