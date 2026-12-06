"use client";

import Link from "next/link";
import { useState } from "react";
import { ItemCard } from "@/components/ItemCard";
import { Empty, ErrorBox, Spinner } from "@/components/ui";
import { api } from "@/lib/api";
import { useLoad, useRequireAuth } from "@/lib/hooks";
import { useI18n } from "@/lib/i18n";

const TABS = ["all", "ACTIVE", "RESERVED", "HIDDEN"] as const;

export default function MyItemsPage() {
  const { user } = useRequireAuth();
  const { data, error, loading, reload } = useLoad(() => (user ? api.myItems() : Promise.resolve([])), [user?.id]);
  const [tab, setTab] = useState<(typeof TABS)[number]>("all");
  const { t } = useI18n();

  if (!user || loading) return <Spinner />;
  if (error) return <ErrorBox message={error} onRetry={reload} />;
  const items = (data ?? []).filter((i) => tab === "all" || i.status === tab);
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
            <ItemCard key={i.id} item={i} showStatus />
          ))}
        </div>
      )}
    </>
  );
}
