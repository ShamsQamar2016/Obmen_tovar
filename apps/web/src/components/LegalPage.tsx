"use client";

import { formatDate } from "@obmen/shared";
import { LEGAL_UPDATED, type LegalDoc } from "@/lib/legal";
import { useI18n } from "@/lib/i18n";
import type { Lang } from "@obmen/shared";

export function LegalPage({ docs }: { docs: Record<Lang, LegalDoc> }) {
  const { lang } = useI18n();
  const d = docs[lang];
  return (
    <article className="card mx-auto max-w-3xl p-6 sm:p-10">
      <h1 className="text-[1.6rem] font-bold leading-tight [overflow-wrap:anywhere] sm:text-3xl">{d.title}</h1>
      <p className="mt-1 text-sm text-stone-500">
        {d.updated}: {formatDate(`${LEGAL_UPDATED}T00:00:00Z`, lang)}
      </p>
      <p className="mt-5 text-stone-700">{d.intro}</p>
      {d.sections.map((s) => (
        <section key={s.h} className="mt-7">
          <h2 className="text-lg font-semibold">{s.h}</h2>
          <ul className="mt-2 list-disc space-y-1.5 pl-5 text-stone-700">
            {s.items.map((i) => (
              <li key={i}>{i}</li>
            ))}
          </ul>
        </section>
      ))}
    </article>
  );
}
