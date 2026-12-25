"use client";

import { formatDate, itemText, formatSum } from "@obmen/shared";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ItemPhoto } from "@/components/ItemCard";
import { Avatar, Empty, ErrorBox, Spinner } from "@/components/ui";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useLoad } from "@/lib/hooks";
import { useI18n } from "@/lib/i18n";

export default function ChainPage() {
  const { id } = useParams<{ id: string }>();
  const { user: me } = useAuth();
  const { t, lang } = useI18n();
  const profile = useLoad(() => api.user(id), [id]);
  const chain = useLoad(() => api.chain(id), [id]);

  if (profile.loading || chain.loading) return <Spinner />;
  if (profile.error || chain.error) return <ErrorBox message={(profile.error || chain.error)!} />;
  if (!profile.data || !chain.data) return null;

  const user = profile.data.user;
  const links = chain.data;
  const isMe = me?.id === id;

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-6 flex items-center gap-3">
        <Avatar name={user.name} url={user.avatarUrl} size={56} />
        <div>
          <h1 className="text-2xl font-bold">{isMe ? t("chain.mine") : t("chain.of", { name: user.name })}</h1>
          <p className="text-stone-500">{t("chain.subtitle", { n: links.length })}</p>
        </div>
      </div>

      {!links.length ? (
        <Empty
          title={t("chain.emptyTitle")}
          text={isMe ? t("chain.emptyMine") : t("chain.emptyOther")}
          action={isMe ? <Link href="/" className="btn-primary">{t("chain.findItem")}</Link> : undefined}
        />
      ) : (
        <ol className="relative space-y-0">
          <li className="flex items-center gap-4 pb-2">
            <ItemPhoto item={links[0].gave} small className="h-20 w-20 shrink-0 rounded-2xl ring-4 ring-brand/20" />
            <div>
              <div className="text-xs font-semibold text-brand">{t("chain.start")}</div>
              <Link href={`/items/${links[0].gave.id}`} className="text-lg font-semibold hover:underline">{itemText(links[0].gave).title}</Link>
            </div>
          </li>
          {links.map((l, i) => (
            <li key={l.tradeId}>
              <div className="ml-10 border-l-2 border-dashed border-brand/40 py-3 pl-6 text-sm text-stone-500">
                {t("chain.step", { n: i + 1 })} · {formatDate(l.date, lang)} ·{" "}
                <Link href={`/users/${l.partner.id}`} className="hover:underline">
                  {t("chain.with", { name: l.partner.name })}
                </Link>
                {l.cash !== 0 && (
                  <> · {t(l.cash > 0 ? "chain.gaveCash" : "chain.gotCash", { sum: formatSum(Math.abs(l.cash), lang) })}</>
                )}
                {i > 0 && links[i - 1].got.id !== l.gave.id && (
                  <div className="mt-1 text-xs text-stone-400">{t("chain.otherItem", { title: itemText(l.gave).title })}</div>
                )}
              </div>
              <div className="flex items-center gap-4">
                <ItemPhoto item={l.got} small className={`h-20 w-20 shrink-0 rounded-2xl ${i === links.length - 1 ? "ring-4 ring-emerald-300" : ""}`} />
                <div>
                  {i === links.length - 1 && <div className="text-xs font-semibold text-emerald-600">{t("chain.now")}</div>}
                  <Link href={`/items/${l.got.id}`} className="text-lg font-semibold hover:underline">{itemText(l.got).title}</Link>
                </div>
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
