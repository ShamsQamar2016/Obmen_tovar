"use client";

import { CATEGORIES, REGIONS, regionLabel, type Item, type TKey } from "@obmen/shared";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Hero } from "@/components/Hero";
import { ItemCard } from "@/components/ItemCard";
import { Empty, ErrorBox, Spinner } from "@/components/ui";
import { SafetyTips } from "@/components/SafetyTips";
import { useAuth } from "@/lib/auth";
import { api } from "@/lib/api";
import { useI18n } from "@/lib/i18n";

function HowItWorks() {
  const { t } = useI18n();
  const steps = [
    { icon: "📸", title: t("home.how1Title"), text: t("home.how1Text") },
    { icon: "🔄", title: t("home.how2Title"), text: t("home.how2Text") },
    { icon: "🤝", title: t("home.how3Title"), text: t("home.how3Text") },
  ];
  return (
    <section className="mb-12">
      <h2 className="mb-5 text-2xl font-bold tracking-tight">{t("home.howTitle")}</h2>
      <ol className="grid gap-4 md:grid-cols-3">
        {steps.map((s, i) => (
          <li key={i} className="relative rounded-2xl bg-white p-5 shadow-sm ring-1 ring-stone-200/80">
            <div className="flex items-center gap-3">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-green-50 to-emerald-100 text-2xl">{s.icon}</span>
              <span className="text-sm font-bold text-indigo-900/40">0{i + 1}</span>
            </div>
            <h3 className="mt-4 text-lg font-semibold">{s.title}</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-stone-600">{s.text}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** Алмашув занжири: мисол (скрепкадан уйгача) ва ўз занжирингизга ҳавола. */
function ChainExplainer() {
  const { t } = useI18n();
  const { user } = useAuth();
  const steps = t("home.steps").split("|");
  return (
    <div className="flex h-full flex-col rounded-2xl bg-white p-5 shadow-sm ring-1 ring-stone-200/80">
      <h3 className="flex items-center gap-2.5 text-lg font-semibold">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-[#0d9511] text-white shadow-sm shadow-emerald-700/30">
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M9 15 15 9" />
            <path d="M11 6.5 13 4.5a4.2 4.2 0 0 1 6 6l-2 2" />
            <path d="M13 17.5l-2 2a4.2 4.2 0 0 1-6-6l2-2" />
          </svg>
        </span>
        {t("home.chainTitle")}
      </h3>
      <ol className="mt-4 flex flex-wrap items-center gap-1.5">
        {steps.map((s, i) => (
          <li key={i} className="flex items-center gap-1.5">
            <span
              className={`whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${
                i === steps.length - 1 ? "bg-emerald-100 text-emerald-800" : i === 0 ? "bg-indigo-50 text-indigo-800" : "bg-stone-100 text-stone-700"
              }`}
            >
              {s}
            </span>
            {i < steps.length - 1 && <span className="text-xs text-stone-400" aria-hidden>→</span>}
          </li>
        ))}
      </ol>
      <p className="mt-4 flex-1 text-sm leading-relaxed text-stone-600">{t("home.chainText")}</p>
      <Link
        href={user ? `/users/${user.id}/chain` : "/login?next=/items/new"}
        className="mt-4 inline-flex w-fit items-center gap-1.5 text-sm font-semibold text-[#0a7a0e] hover:underline"
      >
        {user ? t("home.chainSee") : t("home.chainStart")} →
      </Link>
    </div>
  );
}

/** Эълонлар юкланаётганда — карточка шаклидаги «скелет». */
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

export default function HomePage() {
  const { t, lang } = useI18n();
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [city, setCity] = useState("");
  const [items, setItems] = useState<Item[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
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
      const page = await api.items({ q: query, category, city, cursor: reset ? undefined : (cursor ?? undefined) });
      setItems((prev) => (reset ? page.items : [...prev, ...page.items]));
      setCursor(page.nextCursor);
    } catch (e) {
      setError(e instanceof Error ? e.message : t("common.error"));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, category, city]);

  return (
    <>
      <Hero />
      <HowItWorks />
      <section className="mb-12 grid gap-4 md:grid-cols-2">
        <ChainExplainer />
        <SafetyTips />
      </section>
      <section id="feed" className="scroll-mt-24">
        <h2 className="mb-4 text-2xl font-bold tracking-tight">{t("home.latest")}</h2>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setQuery(q.trim());
          }}
          className="mb-4 flex flex-col gap-2 rounded-2xl bg-white p-2 shadow-sm ring-1 ring-stone-200 sm:flex-row"
        >
          <input
            className="min-w-0 flex-1 rounded-xl px-3.5 py-2.5 outline-none placeholder:text-stone-400 focus:bg-stone-50"
            placeholder={t("home.searchPlaceholder")}
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
          <select
            className="rounded-xl bg-stone-100 px-3 py-2.5 text-sm font-medium text-stone-700 outline-none hover:bg-stone-200/70 sm:w-56"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            aria-label={t("profile.region")}
          >
            <option value="">{t("home.allRegions")}</option>
            {REGIONS.map((r) => (
              <option key={r} value={r}>{regionLabel(r, lang)}</option>
            ))}
          </select>
          <button className="btn-primary shrink-0 !px-6">{t("home.search")}</button>
        </form>

        <CategoryTiles value={category} onChange={setCategory} />

        {error && <ErrorBox message={error} onRetry={() => load(true)} />}
        {loading && slow && (
          <p className="mb-4 flex rounded-xl bg-emerald-50/70 py-2.5 items-center justify-center gap-2 text-sm text-stone-500" role="status">
            <span className="h-2 w-2 animate-ping rounded-full bg-[#0d9511]" /> {t("home.wakeUp")}
          </p>
        )}
        {!error && !loading && items.length === 0 && (
          <Empty
            title={t("home.nothingFound")}
            text={
              city && !query && !category
                ? t("home.emptyRegion", { region: regionLabel(city, lang) })
                : query || category || city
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
      </section>
    </>
  );
}

/**
 * Тоифалар: катта квадрат плиткалар (белги + ном). Телефонда икки қатор (7 + 6) бўлиб ёнга сурилади,
 * катта экранда ҳаммаси бир кўринишда туради.
 */
function CategoryTiles({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const { t } = useI18n();
  const tiles = [{ id: "", icon: "" }, ...CATEGORIES];
  return (
    <div className="-mx-4 mb-6 overflow-x-auto px-4 pb-2 [scrollbar-width:none] sm:mx-0 sm:overflow-visible sm:px-0 [&::-webkit-scrollbar]:hidden">
      <div className="grid w-max grid-cols-[repeat(7,78px)] gap-x-2 gap-y-3 sm:w-auto sm:grid-cols-7 lg:grid-cols-[repeat(13,minmax(0,1fr))]">
        {tiles.map((c) => {
          const active = c.id === value;
          const label = c.id ? t(`cat.${c.id}` as TKey) : t("home.allCategories");
          return (
            <button
              key={c.id || "all"}
              type="button"
              onClick={() => onChange(active ? "" : c.id)}
              aria-pressed={active}
              className="group flex flex-col items-center gap-1.5 text-center"
            >
              <span
                className={`flex aspect-square w-full max-w-[76px] items-center justify-center rounded-2xl text-[32px] transition duration-200 ${
                  active
                    ? "bg-emerald-50 shadow-md shadow-emerald-900/10 ring-2 ring-brand"
                    : "bg-white shadow-sm ring-1 ring-stone-200 group-hover:-translate-y-0.5 group-hover:shadow-md group-hover:ring-stone-300"
                }`}
              >
                {c.id ? (
                  <span className="transition-transform duration-200 group-hover:scale-110">{c.icon}</span>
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
            </button>
          );
        })}
      </div>
    </div>
  );
}
