"use client";

import { REGIONS, isFreeOnlyCategory, itemText, regionLabel, type Item } from "@obmen/shared";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ItemPhoto } from "@/components/ItemCard";
import { RegionPicker } from "@/components/RegionPicker";
import { ErrorBox, Spinner } from "@/components/ui";
import { api, ApiError, type AiSwapResult } from "@/lib/api";
import { useLoad, useRequireAuth } from "@/lib/hooks";
import { useI18n } from "@/lib/i18n";

const REGIONS_KEY = "obmen_regions";

/** Эълон карточкаси: босилса танланади/бекор бўлади. reason — AI нима учун таклиф қилгани. */
function PickCard({ item, reason, on, onToggle }: { item: Item; reason?: string; on: boolean; onToggle: () => void }) {
  const { t, lang } = useI18n();
  return (
    <div className={`relative overflow-hidden rounded-2xl bg-white ring-2 transition ${on ? "ring-brand shadow-lg shadow-emerald-900/10" : "ring-stone-200 hover:ring-stone-300"}`}>
      <button type="button" onClick={onToggle} aria-pressed={on} className="block w-full text-left">
        <div className="relative">
          <ItemPhoto item={item} className="aspect-[4/3] w-full bg-stone-100" />
          <span
            className={`absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full text-lg font-bold shadow ${on ? "bg-brand text-white" : "bg-white/90 text-stone-400"}`}
          >
            {on ? "✓" : "+"}
          </span>
        </div>
        <div className="p-3">
          <div className="truncate font-semibold">{itemText(item).title}</div>
          <div className="truncate text-xs text-stone-500">{regionLabel(item.city, lang)} · {item.owner.name}</div>
          {reason && <p className="mt-2 rounded-lg bg-violet-50 px-2 py-1.5 text-xs text-violet-800">{reason}</p>}
        </div>
      </button>
      <Link href={`/items/${item.id}`} target="_blank" className="block border-t border-stone-100 px-3 py-1.5 text-center text-xs text-stone-500 hover:bg-stone-50">
        {t("swap.open")} ↗
      </Link>
    </div>
  );
}

/**
 * «Алмаштириш»: эгаси ўз буюмини нимага алмашишни танлайди. AI мос эълонларни таклиф қилади,
 * эгаси ўзи ҳам қидиради; танланганларга таклифни фақат эгасининг ўзи юборади.
 */
export function SwapView({ id }: { id: string }) {
  const { t } = useI18n();
  const { user } = useRequireAuth();
  const { data: item, error } = useLoad(() => api.item(id), [id, user?.id]);
  const [cities, setCities] = useState<string[]>([]);
  const [ready, setReady] = useState(false);
  const [ai, setAi] = useState<AiSwapResult | null>(null);
  const [aiState, setAiState] = useState<"idle" | "loading" | "off" | "error">("idle");
  const [aiError, setAiError] = useState("");
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const [found, setFound] = useState<Item[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [searching, setSearching] = useState(false);
  const [picked, setPicked] = useState<Map<string, Item>>(new Map());
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<{ sent: number; failed: string[] } | null>(null);

  // Бош саҳифада танланган ҳудудлар шу ерда ҳам ишлатилади.
  useEffect(() => {
    const saved = (localStorage.getItem(REGIONS_KEY) ?? "").split(",").filter((r) => (REGIONS as readonly string[]).includes(r));
    setCities(saved);
    setReady(true);
  }, []);

  const own = !!user && !!item && item.owner.id === user.id;
  const usable = own && (item.status === "ACTIVE" || item.status === "HIDDEN") && !isFreeOnlyCategory(item.category);

  async function askAi() {
    setAiState("loading");
    try {
      setAi(await api.aiSwap(id, cities));
      setAiState("idle");
    } catch (e) {
      if (e instanceof ApiError && e.code === "ai_off") setAiState("off");
      else {
        setAiError(e instanceof Error ? e.message : t("common.error"));
        setAiState("error");
      }
    }
  }

  useEffect(() => {
    if (ready && usable) void askAi();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, usable, cities.join(",")]);

  async function search(reset: boolean) {
    setSearching(true);
    try {
      const page = await api.items({ q: query, kind: "swap", city: cities.join(",") || undefined, cursor: reset ? undefined : (cursor ?? undefined) });
      // Текин, сотувдаги ва ижарадаги буюмлар алмашувга эмас: уларга буюм таклиф қилинмайди.
      const others = page.items.filter((i) => i.owner.id !== user?.id && !i.free && (i.kind || "swap") === "swap");
      setFound((prev) => (reset ? others : [...prev, ...others]));
      setCursor(page.nextCursor);
    } catch {
      /* қидирув хатоси саҳифани бузмасин */
    } finally {
      setSearching(false);
    }
  }

  useEffect(() => {
    if (ready && usable) void search(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, usable, query, cities.join(",")]);

  // Ёзиш тўхтагач 300 мс ўтиб қидиради.
  useEffect(() => {
    const timer = setTimeout(() => setQuery(q.trim()), 300);
    return () => clearTimeout(timer);
  }, [q]);

  const toggle = (i: Item) =>
    setPicked((prev) => {
      const next = new Map(prev);
      if (next.has(i.id)) next.delete(i.id);
      else next.set(i.id, i);
      return next;
    });

  function pickCities(next: string[]) {
    setCities(next);
    localStorage.setItem(REGIONS_KEY, next.join(","));
  }

  async function send() {
    if (!item) return;
    setSending(true);
    const sentIds = new Set<string>();
    const failed: string[] = [];
    for (const target of picked.values()) {
      try {
        await api.createOffer({ targetItemId: target.id, offeredItemId: item.id, cashTopUp: 0, message: message.trim() || null });
        sentIds.add(target.id);
      } catch (e) {
        failed.push(`${itemText(target).title}: ${e instanceof Error ? e.message : t("common.error")}`);
      }
    }
    setResult({ sent: sentIds.size, failed });
    setPicked(new Map());
    setSending(false);
    // Юборилганлар AI рўйхатидан ва қидирувдан чиқиб кетади.
    setAi((prev) => prev && { ...prev, picks: prev.picks.filter((p) => !sentIds.has(p.item.id)) });
    setFound((prev) => prev.filter((i) => !sentIds.has(i.id)));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  if (error) return <ErrorBox message={error} />;
  if (!user || !item) return <Spinner />;
  if (!own) return <ErrorBox message={t("editItem.notYours")} />;

  const aiIds = new Set((ai?.picks ?? []).map((p) => p.item.id));

  return (
    <div className="mx-auto max-w-5xl pb-28">
      <Link href={`/items/${item.id}`} className="mb-4 inline-flex items-center gap-1 text-sm text-stone-500 hover:text-stone-800">← {t("common.back")}</Link>
      <div className="card mb-6 flex items-center gap-4 p-4">
        <ItemPhoto item={item} small className="h-20 w-20 shrink-0 rounded-2xl bg-stone-100" />
        <div className="min-w-0">
          <h1 className="text-xl font-bold sm:text-2xl">{t("swap.title")}</h1>
          <p className="truncate text-stone-600">
            {t("swap.yourItem")}: <b>{item.title}</b>
          </p>
        </div>
      </div>

      {!usable ? (
        <p className="rounded-xl bg-amber-50 p-4 text-amber-800">{t("swap.unavailable")}</p>
      ) : (
        <>
          {result && (
            <div className="mb-6 rounded-2xl bg-emerald-50 p-4 text-emerald-900 ring-1 ring-emerald-200">
              {result.sent > 0 && <p className="font-semibold">{t("swap.sent", { n: String(result.sent) })}</p>}
              {result.failed.map((f) => (
                <p key={f} className="mt-1 text-sm text-red-700">{f}</p>
              ))}
              <Link href="/offers" className="mt-2 inline-block text-sm font-semibold text-emerald-800 underline">{t("swap.toOffers")} →</Link>
            </div>
          )}

          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-stone-600">{t("swap.lead")}</p>
            <RegionPicker value={cities} onChange={pickCities} className="w-full sm:w-64" />
          </div>

          {aiState !== "off" && (
            <section className="mb-8 rounded-[22px] bg-violet-50 p-4 ring-1 ring-violet-100 sm:p-5">
              <h2 className="mb-3 text-lg font-bold">{t("swap.aiTitle")}</h2>
              {aiState === "loading" ? (
                <div className="flex items-center gap-3 py-6 text-violet-800">
                  <span className="h-3 w-3 animate-ping rounded-full bg-violet-500" /> {t("swap.aiLoading")}
                </div>
              ) : aiState === "error" ? (
                <div className="flex flex-wrap items-center gap-3 text-sm text-red-700">
                  {aiError}
                  <button className="btn-ghost" onClick={askAi}>{t("common.retry")}</button>
                </div>
              ) : ai && ai.picks.length ? (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                  {ai.picks.map((p) => (
                    <PickCard key={p.item.id} item={p.item} reason={p.reason} on={picked.has(p.item.id)} onToggle={() => toggle(p.item)} />
                  ))}
                </div>
              ) : ai ? (
                <p className="text-sm text-stone-600">{t("swap.aiNone")}</p>
              ) : null}
              {ai && ai.ideas.length > 0 && (
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <span className="text-sm text-stone-600">{t("swap.ideas")}</span>
                  {ai.ideas.map((idea) => (
                    <button
                      key={idea}
                      type="button"
                      onClick={() => {
                        setQ(idea);
                        document.getElementById("swap-manual")?.scrollIntoView({ behavior: "smooth" });
                      }}
                      className="rounded-full bg-white px-3 py-1 text-sm text-violet-800 ring-1 ring-violet-200 hover:bg-violet-50"
                    >
                      {idea}
                    </button>
                  ))}
                </div>
              )}
            </section>
          )}

          <section id="swap-manual" className="scroll-mt-3">
            <h2 className="mb-1 text-lg font-bold">{t("swap.manualTitle")}</h2>
            <p className="mb-3 text-sm text-stone-600">{t("swap.manualHint")}</p>
            <input
              className="input mb-4"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={t("home.searchPlaceholder")}
              aria-label={t("home.search")}
            />
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {found
                .filter((i) => !aiIds.has(i.id))
                .map((i) => (
                  <PickCard key={i.id} item={i} on={picked.has(i.id)} onToggle={() => toggle(i)} />
                ))}
            </div>
            {searching && <Spinner />}
            {!searching && !found.length && <p className="py-6 text-center text-stone-500">{t("home.nothingFound")}</p>}
            {!searching && cursor && (
              <div className="mt-6 text-center">
                <button className="btn-ghost" onClick={() => search(false)}>{t("home.loadMore")}</button>
              </div>
            )}
          </section>
        </>
      )}

      {picked.size > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-stone-200 bg-white/95 p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] shadow-[0_-8px_30px_rgba(0,0,0,0.08)] backdrop-blur">
          <div className="mx-auto flex max-w-5xl flex-col gap-2 sm:flex-row sm:items-center">
            <div className="flex -space-x-2">
              {[...picked.values()].slice(0, 5).map((i) => (
                <ItemPhoto key={i.id} item={i} small className="h-10 w-10 rounded-full bg-stone-100 !text-lg ring-2 ring-white" />
              ))}
            </div>
            <input
              className="input flex-1"
              value={message}
              maxLength={1000}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={t("offerForm.messagePlaceholder")}
            />
            <button className="btn-primary shrink-0 justify-center" disabled={sending} onClick={send}>
              {sending ? t("swap.sending") : t("swap.send", { n: String(picked.size) })}
            </button>
          </div>
          <p className="mx-auto mt-1 max-w-5xl text-xs text-stone-500">{t("swap.note")}</p>
        </div>
      )}
    </div>
  );
}
