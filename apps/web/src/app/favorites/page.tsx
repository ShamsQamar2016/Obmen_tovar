"use client";

import Link from "next/link";
import { ItemCard } from "@/components/ItemCard";
import { Empty, ErrorBox, Spinner } from "@/components/ui";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { HeartIcon, useFavorites } from "@/lib/favorites";
import { useLoad } from "@/lib/hooks";
import { useI18n } from "@/lib/i18n";

export default function FavoritesPage() {
  const { user, loading: authLoading } = useAuth();
  const { ids, ready } = useFavorites();
  const { t } = useI18n();
  const { data, error, loading, reload } = useLoad(() => (user ? api.favorites() : Promise.resolve([])), [user?.id]);

  if (authLoading) return <Spinner />;
  if (!user) {
    return (
      <div className="mx-auto max-w-md py-10 text-center">
        <div className="mx-auto mb-4 flex h-24 w-24 items-center justify-center rounded-full bg-rose-50 text-rose-500">
          <HeartIcon filled className="h-12 w-12" />
        </div>
        <h1 className="text-2xl font-bold">{t("fav.promptTitle")}</h1>
        <p className="mt-2 text-stone-600">{t("fav.promptText")}</p>
        <Link href="/login?next=%2Ffavorites" className="btn-primary mt-6 w-full justify-center">
          {t("fav.promptLogin")}
        </Link>
      </div>
    );
  }
  if (loading && !data) return <Spinner />;
  if (error) return <ErrorBox message={error} onRetry={reload} />;
  // Шу саҳифада юракча олиб ташланса, эълон рўйхатдан дарров йўқолади.
  const items = (data ?? []).filter((i) => !ready || ids.has(i.id));

  return (
    <>
      <h1 className="mb-5 flex items-center gap-2 text-2xl font-bold">
        <HeartIcon filled className="h-7 w-7 text-rose-500" /> {t("fav.title")}
        {items.length > 0 && <span className="text-lg font-medium text-stone-400">({items.length})</span>}
      </h1>
      {items.length === 0 ? (
        <Empty title={t("fav.emptyTitle")} text={t("fav.emptyText")} action={<Link href="/" className="btn-primary">{t("nav.home")}</Link>} />
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
          {items.map((i) => (
            <ItemCard key={i.id} item={i} />
          ))}
        </div>
      )}
    </>
  );
}
