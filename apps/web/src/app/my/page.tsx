"use client";

import Link from "next/link";
import { useState } from "react";
import { ItemCard } from "@/components/ItemCard";
import { Empty, ErrorBox, Spinner } from "@/components/ui";
import { api } from "@/lib/api";
import { useLoad, useRequireAuth } from "@/lib/hooks";

const TABS = [
  { id: "all", label: "Ҳаммаси" },
  { id: "ACTIVE", label: "Алмашувда" },
  { id: "RESERVED", label: "Келишилган" },
  { id: "HIDDEN", label: "Яширин" },
] as const;

export default function MyItemsPage() {
  const { user } = useRequireAuth();
  const { data, error, loading, reload } = useLoad(() => (user ? api.myItems() : Promise.resolve([])), [user?.id]);
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("all");

  if (!user || loading) return <Spinner />;
  if (error) return <ErrorBox message={error} onRetry={reload} />;
  const items = (data ?? []).filter((i) => tab === "all" || i.status === tab);
  const hiddenCount = (data ?? []).filter((i) => i.status === "HIDDEN").length;

  return (
    <>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Менинг буюмларим</h1>
        <Link href="/items/new" className="btn-primary">＋ Буюм қўшиш</Link>
      </div>
      {hiddenCount > 0 && (
        <p className="mb-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-800">
          Сизда {hiddenCount} та яширин буюм бор. Алмашувда олган буюмларингизни қайта алмашувга қўйиб, занжирни давом эттиринг! 📎➡️🏠
        </p>
      )}
      <div className="mb-5 flex gap-2 overflow-x-auto">
        {TABS.map((t) => (
          <button key={t.id} onClick={() => setTab(t.id)} className={`shrink-0 rounded-full px-4 py-1.5 text-sm ${tab === t.id ? "bg-stone-900 text-white" : "bg-white ring-1 ring-stone-200"}`}>
            {t.label}
          </button>
        ))}
      </div>
      {items.length === 0 ? (
        <Empty title="Буюм йўқ" text="Кераксиз буюмингизни жойланг — балки кимгадир айнан шу керакдир." action={<Link href="/items/new" className="btn-primary">Буюм қўшиш</Link>} />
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
