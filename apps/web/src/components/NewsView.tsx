"use client";

import { THUMB, formatDate, tgTextParts, thumb, type ChannelPost, type TextPart } from "@obmen/shared";
import { useState } from "react";
import { Empty, ErrorBox, Spinner } from "@/components/ui";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { channelUrl, useTelegramChannel } from "@/lib/channel";
import { useLoad } from "@/lib/hooks";
import { useI18n } from "@/lib/i18n";

function Part({ p }: { p: TextPart }) {
  const cls = [
    p.bold && "font-semibold",
    p.italic && "italic",
    p.underline && "underline",
    p.strike && "line-through",
    p.code && "rounded bg-stone-100 px-1 font-mono text-[0.9em]",
  ]
    .filter(Boolean)
    .join(" ");
  if (p.href) {
    return (
      <a href={p.href} target="_blank" rel="noopener noreferrer nofollow" className={`${cls} break-words text-brand underline-offset-2 hover:underline`}>
        {p.text}
      </a>
    );
  }
  return cls ? <span className={cls}>{p.text}</span> : <>{p.text}</>;
}

function Photos({ photos }: { photos: string[] }) {
  if (!photos.length) return null;
  if (photos.length === 1) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={thumb(photos[0], THUMB.card)} alt="" loading="lazy" className="max-h-[32rem] w-full rounded-xl bg-stone-100 object-contain" />;
  }
  return (
    <div className="grid grid-cols-2 gap-1.5">
      {photos.slice(0, 4).map((src, i) => (
        <div key={src} className="relative aspect-square overflow-hidden rounded-lg bg-stone-100">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={thumb(src, THUMB.card)} alt="" loading="lazy" className="h-full w-full object-cover" />
          {i === 3 && photos.length > 4 && (
            <span className="absolute inset-0 grid place-items-center bg-black/45 text-2xl font-bold text-white">+{photos.length - 4}</span>
          )}
        </div>
      ))}
    </div>
  );
}

function PostCard({ post, onHide }: { post: ChannelPost; onHide?: () => void }) {
  const { t, lang } = useI18n();
  const parts = tgTextParts(post.text, post.entities);
  return (
    <article className="card space-y-3 p-4 sm:p-5">
      <Photos photos={post.photos} />
      {parts.length > 0 && (
        <p className="whitespace-pre-line break-words leading-relaxed text-stone-800">
          {parts.map((p, i) => (
            <Part key={i} p={p} />
          ))}
        </p>
      )}
      {post.media && <p className="rounded-xl bg-sky-50 p-3 text-sm text-sky-800">{t("news.mediaHint")}</p>}
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-stone-500">
        <span>
          {formatDate(post.postedAt, lang)}
          {post.editedAt ? ` · ${t("news.edited")}` : ""}
        </span>
        <span className="flex items-center gap-3">
          {onHide && (
            <button type="button" onClick={onHide} className="text-stone-400 hover:text-red-600 hover:underline">
              {t("news.hide")}
            </button>
          )}
          {post.url && (
            <a href={post.url} target="_blank" rel="noopener noreferrer" className="font-medium text-sky-600 hover:underline">
              {t("news.openInTg")} ↗
            </a>
          )}
        </span>
      </div>
    </article>
  );
}

export function NewsView() {
  const { t } = useI18n();
  const { user } = useAuth();
  const channel = useTelegramChannel();
  const first = useLoad(() => api.channelPosts(), []);
  const [more, setMore] = useState<ChannelPost[]>([]);
  const [next, setNext] = useState<string | null | undefined>(undefined);
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const [loadingMore, setLoadingMore] = useState(false);

  const cursor = next === undefined ? first.data?.next ?? null : next;
  const posts = [...(first.data?.items ?? []), ...more].filter((p) => !hidden.has(p.id));

  async function loadMore() {
    if (!cursor) return;
    setLoadingMore(true);
    try {
      const page = await api.channelPosts(cursor);
      setMore((m) => [...m, ...page.items]);
      setNext(page.next);
    } finally {
      setLoadingMore(false);
    }
  }

  async function hide(id: string) {
    if (!confirm(t("news.hideConfirm"))) return;
    await api.hideChannelPost(id);
    setHidden((h) => new Set(h).add(id));
  }

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-[26px] bg-ink p-6 text-white">
        <div>
          <h1 className="display text-[1.75rem]">{t("news.title")}</h1>
          <p className="text-sm text-white/85">{t("news.subtitle")}</p>
        </div>
        {channel && (
          <a
            href={channelUrl(channel)}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-full bg-white px-5 py-2.5 font-semibold text-ink transition hover:bg-pad"
          >
            {t("news.subscribe")}
          </a>
        )}
      </div>
      {first.loading && !first.data ? (
        <Spinner />
      ) : first.error ? (
        <ErrorBox message={first.error} onRetry={first.reload} />
      ) : !posts.length ? (
        <Empty title={t("news.empty")} />
      ) : (
        <div className="space-y-4">
          {posts.map((p) => (
            <PostCard key={p.id} post={p} onHide={user?.isAdmin && !p.id.startsWith("item-") ? () => void hide(p.id) : undefined} />
          ))}
          {cursor && (
            <button type="button" onClick={loadMore} disabled={loadingMore} className="btn-ghost w-full justify-center">
              {loadingMore ? t("common.loading") : t("news.more")}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
