"use client";

import { CATEGORIES, REGIONS, type Item } from "@obmen/shared";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ItemCard } from "@/components/ItemCard";
import { Empty, ErrorBox, Spinner } from "@/components/ui";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";

const STEPS = ["📎 Скрепка", "🖊️ Ручка", "🚪 Эшик дастаси", "🔥 Плита", "⚡ Генератор", "🎉 ...", "🏠 Уй"];

function Hero() {
  const { user } = useAuth();
  return (
    <section className="mb-8 overflow-hidden rounded-3xl bg-gradient-to-br from-brand to-orange-500 p-6 text-white sm:p-10">
      <h1 className="max-w-2xl text-3xl font-extrabold leading-tight sm:text-4xl">Буюмни буюмга алмашинг. Пулсиз.</h1>
      <p className="mt-3 max-w-2xl text-white/90">
        Канадалик Кайл Макдональд битта қизил скрепкани 14 марта алмаштириб, бир йилда уйга эга бўлган. Сиз ҳам
        кераксиз буюмингиздан бошланг — ҳар бир алмашув занжирингизни узайтиради.
      </p>
      <div className="mt-5 flex flex-wrap items-center gap-1.5 text-sm">
        {STEPS.map((s, i) => (
          <span key={s} className="flex items-center gap-1.5">
            <span className="rounded-full bg-white/15 px-3 py-1">{s}</span>
            {i < STEPS.length - 1 && <span className="opacity-70">→</span>}
          </span>
        ))}
      </div>
      <div className="mt-6 flex flex-wrap gap-3">
        <Link href={user ? "/items/new" : "/login?next=/items/new"} className="rounded-xl bg-white px-5 py-2.5 font-semibold text-brand hover:bg-white/90">
          Буюмимни жойлаш
        </Link>
        <a href="#feed" className="rounded-xl border border-white/40 px-5 py-2.5 font-semibold hover:bg-white/10">
          Таклифларни кўриш
        </a>
      </div>
    </section>
  );
}

export default function HomePage() {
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
      setError(e instanceof Error ? e.message : "Хатолик");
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
      <section id="feed">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setQuery(q.trim());
          }}
          className="mb-4 flex gap-2"
        >
          <input className="input" placeholder="🔍 Нима қидиряпсиз? Масалан: велосипед" value={q} onChange={(e) => setQ(e.target.value)} />
          <button className="btn-primary shrink-0">Қидириш</button>
        </form>

        <div className="mb-6 flex flex-wrap gap-2">
          <select className="input !w-auto" value={city} onChange={(e) => setCity(e.target.value)} aria-label="Ҳудуд">
            <option value="">📍 Барча ҳудудлар</option>
            {REGIONS.map((r) => (
              <option key={r} value={r}>{r}</option>
            ))}
          </select>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setCategory("")}
              className={`rounded-full px-3 py-1.5 text-sm ${!category ? "bg-stone-900 text-white" : "bg-white text-stone-700 ring-1 ring-stone-200"}`}
            >
              Ҳаммаси
            </button>
            {CATEGORIES.map((c) => (
              <button
                key={c.id}
                onClick={() => setCategory(c.id === category ? "" : c.id)}
                className={`rounded-full px-3 py-1.5 text-sm ${c.id === category ? "bg-stone-900 text-white" : "bg-white text-stone-700 ring-1 ring-stone-200"}`}
              >
                {c.icon} {c.label}
              </button>
            ))}
          </div>
        </div>

        {error && <ErrorBox message={error} onRetry={() => load(true)} />}
        {!error && !loading && items.length === 0 && (
          <Empty
            title="Ҳеч нарса топилмади"
            text={query || category || city ? "Филтрларни ўзгартириб кўринг." : "Биринчи бўлиб буюмингизни жойланг!"}
            action={<Link href="/items/new" className="btn-primary">Буюм қўшиш</Link>}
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
            <button className="btn-ghost" onClick={() => load(false)}>Яна кўрсатиш</button>
          </div>
        )}
      </section>
    </>
  );
}
