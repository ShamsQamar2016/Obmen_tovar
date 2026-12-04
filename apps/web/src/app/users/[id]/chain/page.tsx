"use client";

import { formatDate, formatSum } from "@obmen/shared";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ItemPhoto } from "@/components/ItemCard";
import { Avatar, Empty, ErrorBox, Spinner } from "@/components/ui";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useLoad } from "@/lib/hooks";

export default function ChainPage() {
  const { id } = useParams<{ id: string }>();
  const { user: me } = useAuth();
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
          <h1 className="text-2xl font-bold">{isMe ? "Менинг занжирим" : `${user.name}нинг занжири`}</h1>
          <p className="text-stone-500">📎 Скрепкадан уйгача: {links.length} та алмашув</p>
        </div>
      </div>

      {!links.length ? (
        <Empty
          title="Занжир ҳали бошланмаган"
          text={isMe ? "Биринчи алмашувингизни қилинг — у шу ерда пайдо бўлади. Кайл ҳам битта скрепкадан бошлаган!" : "Бу фойдаланувчи ҳали алмашув қилмаган."}
          action={isMe ? <Link href="/" className="btn-primary">Алмашиш учун буюм топиш</Link> : undefined}
        />
      ) : (
        <ol className="relative space-y-0">
          <li className="flex items-center gap-4 pb-2">
            <ItemPhoto item={links[0].gave} className="h-20 w-20 shrink-0 rounded-2xl ring-4 ring-brand/20" />
            <div>
              <div className="text-xs font-semibold uppercase tracking-wide text-brand">Бошланиш</div>
              <Link href={`/items/${links[0].gave.id}`} className="text-lg font-semibold hover:underline">{links[0].gave.title}</Link>
            </div>
          </li>
          {links.map((l, i) => (
            <li key={l.tradeId}>
              <div className="ml-10 border-l-2 border-dashed border-brand/40 py-3 pl-6 text-sm text-stone-500">
                {i + 1}-алмашув · {formatDate(l.date)} ·{" "}
                <Link href={`/users/${l.partner.id}`} className="hover:underline">{l.partner.name}</Link> билан
                {l.cash !== 0 && <> · 💰 {l.cash > 0 ? "устига берди" : "устига олди"} {formatSum(Math.abs(l.cash))}</>}
                {i > 0 && links[i - 1].got.id !== l.gave.id && (
                  <div className="mt-1 text-xs text-stone-400">(бошқа буюм: {l.gave.title})</div>
                )}
              </div>
              <div className="flex items-center gap-4">
                <ItemPhoto item={l.got} className={`h-20 w-20 shrink-0 rounded-2xl ${i === links.length - 1 ? "ring-4 ring-emerald-300" : ""}`} />
                <div>
                  {i === links.length - 1 && <div className="text-xs font-semibold uppercase tracking-wide text-emerald-600">Ҳозир</div>}
                  <Link href={`/items/${l.got.id}`} className="text-lg font-semibold hover:underline">{l.got.title}</Link>
                </div>
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
