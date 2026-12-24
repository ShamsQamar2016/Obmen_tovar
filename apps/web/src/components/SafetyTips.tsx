"use client";

import { useI18n } from "@/lib/i18n";

/** Хавфсиз алмашув қоидалари: бош саҳифада карта, формаларда ихчам кўринишда. */
export function SafetyTips({ compact = false }: { compact?: boolean }) {
  const { t } = useI18n();
  const tips = [
    { icon: "📷", text: t("safety.1") },
    { icon: "🤝", text: t("safety.2") },
    { icon: "🛑", text: t("safety.3") },
    { icon: "👨‍👩‍👦", text: t("safety.4") },
  ];
  if (compact) {
    return (
      <div className="rounded-xl bg-amber-50/80 p-3.5 ring-1 ring-amber-200/70">
        <p className="flex items-center gap-1.5 text-sm font-semibold text-amber-900">
          <ShieldIcon className="h-4 w-4" /> {t("safety.title")}
        </p>
        <ul className="mt-2 space-y-1.5 text-[13px] leading-snug text-amber-950/80">
          {tips.map((x) => (
            <li key={x.icon} className="flex gap-2">
              <span aria-hidden>{x.icon}</span>
              <span>{x.text}</span>
            </li>
          ))}
        </ul>
      </div>
    );
  }
  return (
    <section className="mb-4">
      <h2 className="display flex items-center gap-3 text-[1.75rem] sm:text-4xl">
        <ShieldIcon className="h-9 w-9 text-brand sm:h-11 sm:w-11" />
        {t("safety.title")}
      </h2>
      <ul className="mt-5 grid gap-x-10 border-t-2 border-ink md:grid-cols-2">
        {tips.map((x) => (
          <li key={x.icon} className="flex gap-3.5 border-b border-[#cfdcc6] py-4 leading-relaxed">
            <span className="text-2xl leading-none" aria-hidden>
              {x.icon}
            </span>
            <span>{x.text}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function ShieldIcon({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M12 3 4.5 6v5.5c0 4.6 3.2 8.4 7.5 9.5 4.3-1.1 7.5-4.9 7.5-9.5V6L12 3Z" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  );
}
