"use client";

import { CATEGORIES, REGIONS, regionLabel, type Item, type TKey } from "@obmen/shared";
import Link from "next/link";
import { useEffect, useState } from "react";
import { HeroScene } from "@/components/HeroScene";
import { ItemCard } from "@/components/ItemCard";
import { Empty, ErrorBox, Spinner } from "@/components/ui";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";

function Hero() {
  const { user } = useAuth();
  const { t } = useI18n();
  // "📎 Скрепка|🖊️ Ручка|..." → эмодзилар (охиргиси — уй, у расмда чизилган)
  const emojis = t("home.steps").split("|").map((x) => x.split(" ")[0]).slice(0, -1);
  return (
    <section className="relative isolate mb-10 min-h-[480px] overflow-hidden rounded-[28px] bg-[#0b1026] text-white shadow-2xl shadow-indigo-950/25 sm:min-h-[460px]">
      <HeroScene emojis={emojis} className="absolute bottom-0 right-0 -z-10 h-auto w-[190%] max-w-none sm:inset-0 sm:h-full sm:w-full" />
      <div className="absolute inset-0 -z-10 bg-gradient-to-b from-[#0b1026]/90 via-[#0b1026]/55 to-transparent sm:bg-gradient-to-r sm:from-[#0b1026]/90 sm:via-[#0b1026]/45 sm:to-transparent" />
      <div className="max-w-xl px-6 pb-52 pt-8 sm:px-12 sm:pb-14 sm:pt-14">
        <span className="inline-flex items-center rounded-full bg-white/10 px-3 py-1 text-sm font-medium text-amber-100 ring-1 ring-white/20 backdrop-blur">
          {t("home.badge")}
        </span>
        <h1 className="mt-5 bg-gradient-to-r from-white via-amber-50 to-amber-200 bg-clip-text text-4xl font-extrabold leading-[1.08] tracking-tight text-transparent sm:text-5xl lg:text-[56px]">
          {t("home.heroTitle")}
        </h1>
        <p className="mt-4 max-w-lg text-base leading-relaxed text-indigo-100/85 sm:text-lg">{t("home.heroText")}</p>
        <div className="mt-7 flex flex-wrap gap-3">
          <Link
            href={user ? "/items/new" : "/login?next=/items/new"}
            className="inline-flex items-center gap-2 rounded-xl bg-brand px-6 py-3 font-semibold text-white shadow-lg shadow-brand/30 transition hover:-translate-y-0.5 hover:bg-brand-dark"
          >
            ＋ {t("home.ctaPost")}
          </Link>
          <a
            href="#feed"
            className="inline-flex items-center gap-2 rounded-xl bg-white/10 px-6 py-3 font-semibold text-white ring-1 ring-white/25 backdrop-blur transition hover:bg-white/20"
          >
            {t("home.ctaBrowse")} ↓
          </a>
        </div>
      </div>
    </section>
  );
}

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
          <li key={i} className="relative rounded-2xl bg-white/80 p-5 shadow-sm ring-1 ring-stone-200/80 backdrop-blur">
            <div className="flex items-center gap-3">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-100 to-orange-100 text-2xl">{s.icon}</span>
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

        <div className="-mx-4 mb-6 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
          {[{ id: "", icon: "✨" }, ...CATEGORIES].map((c) => {
            const active = c.id === category;
            return (
              <button
                key={c.id || "all"}
                onClick={() => setCategory(active ? "" : c.id)}
                className={`shrink-0 rounded-full px-3.5 py-2 text-sm font-medium transition ${
                  active ? "bg-[#1e1b4b] text-white shadow-md shadow-indigo-950/20" : "bg-white text-stone-700 ring-1 ring-stone-200 hover:ring-stone-300"
                }`}
              >
                {c.icon} {c.id ? t(`cat.${c.id}` as TKey) : t("home.all")}
              </button>
            );
          })}
        </div>

        {error && <ErrorBox message={error} onRetry={() => load(true)} />}
        {!error && !loading && items.length === 0 && (
          <Empty
            title={t("home.nothingFound")}
            text={query || category || city ? t("home.tryFilters") : t("home.beFirst")}
            action={<Link href="/items/new" className="btn-primary">{t("nav.addItem")}</Link>}
          />
        )}
        <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
          {items.map((i) => (
            <ItemCard key={i.id} item={i} />
          ))}
        </div>
        {loading && <Spinner />}
        {!loading && cursor && (
          <div className="mt-8 text-center">
            <button className="btn-ghost" onClick={() => load(false)}>{t("home.loadMore")}</button>
          </div>
        )}
      </section>
    </>
  );
}
