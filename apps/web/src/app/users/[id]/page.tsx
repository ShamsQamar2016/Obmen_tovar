"use client";

import { formatDate, regionLabel } from "@obmen/shared";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ItemCard } from "@/components/ItemCard";
import { ReportButton } from "@/components/ReportButton";
import { RatingBadge, ReviewCard } from "@/components/Reviews";
import { useAuth } from "@/lib/auth";
import { Avatar, Empty, ErrorBox, NotFoundView, Spinner } from "@/components/ui";
import { api } from "@/lib/api";
import { useLoad } from "@/lib/hooks";
import { useI18n } from "@/lib/i18n";

export default function UserPage() {
  const { id } = useParams<{ id: string }>();
  const { data, error, notFound, loading, reload } = useLoad(() => api.user(id), [id]);
  const { t, lang } = useI18n();
  const { user: me } = useAuth();
  if (loading) return <Spinner />;
  if (notFound) return <NotFoundView title={t("notFound.userTitle")} />;
  if (error) return <ErrorBox message={error} onRetry={reload} />;
  if (!data) return null;
  const { user, bio, items, tradesCount, rating, reviews } = data;
  const isMe = me?.id === user.id;

  return (
    <>
      <section className="card mb-6 flex flex-col items-center gap-4 p-6 text-center sm:flex-row sm:text-left">
        <Avatar name={user.name} url={user.avatarUrl} size={80} />
        <div className="flex-1">
          <h1 className="text-2xl font-bold">{user.name}</h1>
          <p className="text-sm text-stone-500">
            {user.city && `📍 ${regionLabel(user.city, lang)} · `}
            {t("item.memberSince", { date: formatDate(user.createdAt, lang) })}
          </p>
          <div className="mt-1.5">
            <RatingBadge rating={rating} />
          </div>
          {bio && <p className="mt-2 text-stone-700">{bio}</p>}
          <div className="mt-2">
            <ReportButton target={{ userId: user.id }} ownerId={user.id} />
          </div>
        </div>
        <Link href={`/users/${user.id}/chain`} className="rounded-2xl bg-brand/5 px-6 py-3 text-center hover:bg-brand/10">
          <div className="text-3xl font-extrabold text-brand">{tradesCount}</div>
          <div className="text-sm text-stone-600">{t("user.trades")}</div>
        </Link>
      </section>
      <h2 className="mb-4 text-lg font-semibold">{isMe ? t("user.myActiveItems") : t("user.activeItems")}</h2>
      {items.length ? (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
          {items.map((i) => (
            <ItemCard key={i.id} item={i} />
          ))}
        </div>
      ) : (
        isMe ? (
          <Empty
            title={t("user.noItems")}
            text={t("user.noItemsMine")}
            action={<Link href="/my" className="btn-primary">{t("user.toMyItems")}</Link>}
          />
        ) : (
          <Empty title={t("user.noItems")} />
        )
      )}
      {reviews.length > 0 && (
        <>
          <h2 className="mb-4 mt-10 text-lg font-semibold">
            {t("review.listTitle")} <span className="font-normal text-stone-500">({rating.count})</span>
          </h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {reviews.map((r) => (
              <ReviewCard
                key={r.id}
                review={r}
                actions={
                  <>
                    <ReportButton target={{ reviewId: r.id }} ownerId={r.author.id} small />
                    {me?.isAdmin && (
                      <button
                        type="button"
                        className="text-xs text-red-600 hover:underline"
                        onClick={async () => {
                          if (!confirm(t("admin.confirmDeleteReview"))) return;
                          await api.admin.deleteReview(r.id).catch((e) => alert(e.message));
                          reload();
                        }}
                      >
                        {t("admin.deleteReview")}
                      </button>
                    )}
                  </>
                }
              />
            ))}
          </div>
        </>
      )}
    </>
  );
}
