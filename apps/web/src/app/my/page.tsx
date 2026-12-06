"use client";

import type { Item } from "@obmen/shared";
import Link from "next/link";
import { useState } from "react";
import { ItemCard } from "@/components/ItemCard";
import { Empty, ErrorBox, Spinner } from "@/components/ui";
import { api } from "@/lib/api";
import { useLoad, useRequireAuth } from "@/lib/hooks";
import { useI18n } from "@/lib/i18n";

const TABS = ["all", "ACTIVE", "RESERVED", "HIDDEN"] as const;

/** Карточка тагидаги ўчириш тугмаси: «Ўчирасизми?» деб сўраб, кейин ўчиради. */
function DeleteButton({ item, onDeleted }: { item: Item; onDeleted: (id: string) => void }) {
  const { t } = useI18n();
  const [busy, setBusy] = useState(false);
  async function remove() {
    if (!confirm(`${t("owner.deleteConfirm")}\n\n${item.title}`)) return;
    setBusy(true);
    try {
      await api.deleteItem(item.id);
      onDeleted(item.id);
    } catch (e) {
      alert(e instanceof Error ? e.message : t("common.error"));
      setBusy(false);
    }
  }
  return (
    <button
      onClick={remove}
      disabled={busy}
      aria-label={`${t("owner.delete")}: ${item.title}`}
      className="mt-1.5 w-full rounded-xl bg-red-50 py-2 text-sm font-semibold text-red-700 ring-1 ring-red-200 transition hover:bg-red-100 active:scale-[0.98] disabled:opacity-50"
    >
      {t("owner.delete")}
    </button>
  );
}

/**
 * Яширин буюм: кулранг ва хира. Босилса «Яна алмашувга қўйилсинми?» деб сўралади;
 * «Ҳа»дан кейин оддий карточкага айланади ва кейинги босишда буюм ичига киради.
 */
function HiddenItem({ item, onActivated }: { item: Item; onActivated: (i: Item) => void }) {
  const { t } = useI18n();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);

  async function activate() {
    setBusy(true);
    try {
      onActivated(await api.updateItem(item.id, { status: "ACTIVE" }));
    } catch (e) {
      alert(e instanceof Error ? e.message : t("common.error"));
      setBusy(false);
    }
  }

  return (
    <div className="relative">
      <div className="pointer-events-none opacity-55 grayscale" aria-hidden>
        <ItemCard item={item} showStatus />
      </div>
      {!asking ? (
        <button
          onClick={() => setAsking(true)}
          className="absolute inset-0 flex flex-col justify-start rounded-2xl transition hover:bg-stone-900/5"
          aria-label={t("my.activateAsk")}
        >
          {/* Ёзув расмнинг (4:3) қоқ ўртасида. */}
          <span className="flex aspect-[4/3] w-full items-center justify-center p-2">
            <span className="rounded-full bg-white/95 px-3 py-1.5 text-xs font-semibold text-stone-700 shadow">{t("my.hiddenTap")}</span>
          </span>
        </button>
      ) : (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 rounded-2xl bg-white/90 p-3 text-center backdrop-blur-sm">
          <p className="text-sm font-semibold text-stone-900">{t("my.activateAsk")}</p>
          <div className="flex flex-wrap justify-center gap-2">
            <button className="btn-primary px-3 py-2 text-sm" disabled={busy} onClick={activate}>{t("my.activateYes")}</button>
            <button className="btn-ghost px-3 py-2 text-sm" disabled={busy} onClick={() => setAsking(false)}>{t("my.activateNo")}</button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function MyItemsPage() {
  const { user } = useRequireAuth();
  const { data, error, loading, reload, setData } = useLoad(() => (user ? api.myItems() : Promise.resolve([])), [user?.id]);
  const [tab, setTab] = useState<(typeof TABS)[number]>("all");
  // Шу ерда фаоллаштирилган буюмлар «Яширин» бўлимида ҳам жойида қолади (ранги очилган ҳолда).
  const [revived, setRevived] = useState<string[]>([]);
  const { t } = useI18n();

  if (!user || loading) return <Spinner />;
  if (error) return <ErrorBox message={error} onRetry={reload} />;
  const items = (data ?? []).filter((i) => tab === "all" || i.status === tab || (tab === "HIDDEN" && revived.includes(i.id)));
  const hiddenCount = (data ?? []).filter((i) => i.status === "HIDDEN").length;

  return (
    <>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">{t("my.title")}</h1>
        <Link href="/items/new" className="btn-primary">＋ {t("nav.addItem")}</Link>
      </div>
      {hiddenCount > 0 && (
        <p className="mb-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-800">
          {t("my.hiddenNote", { n: hiddenCount })}
        </p>
      )}
      <div className="mb-5 flex gap-2 overflow-x-auto pb-1">
        {TABS.map((id) => {
          const n = (data ?? []).filter((i) => id === "all" || i.status === id).length;
          return (
            <button
              key={id}
              onClick={() => setTab(id)}
              aria-pressed={tab === id}
              className={`shrink-0 rounded-xl px-5 py-2.5 text-sm font-semibold shadow-sm transition active:scale-95 ${
                tab === id
                  ? "bg-brand text-white shadow-md ring-1 ring-brand"
                  : "bg-emerald-50 text-brand-dark ring-1 ring-emerald-200 hover:bg-emerald-100"
              }`}
            >
              {id === "all" ? t("my.tabAll") : t(`itemStatus.${id}`)} ({n})
            </button>
          );
        })}
      </div>
      {items.length === 0 ? (
        <Empty title={t("my.emptyTitle")} text={t("my.emptyText")} action={<Link href="/items/new" className="btn-primary">{t("nav.addItem")}</Link>} />
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
          {items.map((i) => (
            <div key={i.id} className="flex flex-col">
              {/* Карточка қаторнинг баландлигига чўзилади: ўчириш тугмалари бир чизиқда туради. */}
              <div className="flex-1 [&>*]:h-full">
                {i.status === "HIDDEN" ? (
                  <HiddenItem item={i} onActivated={(u) => {
                      setRevived((r) => [...r, u.id]);
                      setData((d) => (d ?? []).map((x) => (x.id === u.id ? u : x)));
                    }} />
                ) : (
                  <ItemCard item={i} showStatus />
                )}
              </div>
              {i.status !== "RESERVED" && (
                <DeleteButton item={i} onDeleted={(id) => setData((d) => (d ?? []).filter((x) => x.id !== id))} />
              )}
            </div>
          ))}
        </div>
      )}
    </>
  );
}
