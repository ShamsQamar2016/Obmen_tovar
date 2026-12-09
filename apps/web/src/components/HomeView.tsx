"use client";

import type { Item, Page } from "@obmen/shared";
import Link from "next/link";
import { Feed } from "@/components/Feed";
import { Hero } from "@/components/Hero";
import { SafetyTips } from "@/components/SafetyTips";
import { useAuth } from "@/lib/auth";
import { channelUrl, useTelegramChannel } from "@/lib/channel";
import { useI18n } from "@/lib/i18n";

function HowItWorks() {
  const { t } = useI18n();
  const steps = [
    { icon: "📸", title: t("home.how1Title"), text: t("home.how1Text") },
    { icon: "🔄", title: t("home.how2Title"), text: t("home.how2Text") },
    { icon: "🤝", title: t("home.how3Title"), text: t("home.how3Text") },
  ];
  return (
    <section className="mb-12">
      <h2 className="mb-5 text-2xl font-bold tracking-tight">{t("home.howTitle")}</h2>
      <ol className="grid gap-4 md:grid-cols-3">
        {steps.map((s, i) => (
          <li key={i} className="relative rounded-2xl bg-white p-5 shadow-sm ring-1 ring-stone-200/80">
            <div className="flex items-center gap-3">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-green-50 to-emerald-100 text-2xl">{s.icon}</span>
              <span className="text-sm font-bold text-indigo-900/40">0{i + 1}</span>
            </div>
            <h3 className="mt-4 text-lg font-semibold">{s.title}</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-stone-600">{s.text}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** Алмашув занжири: мисол (скрепкадан уйгача) ва ўз занжирингизга ҳавола. */
function ChainExplainer() {
  const { t } = useI18n();
  const { user } = useAuth();
  const steps = t("home.steps").split("|");
  return (
    <div className="flex h-full flex-col rounded-2xl bg-white p-5 shadow-sm ring-1 ring-stone-200/80">
      <h3 className="flex items-center gap-2.5 text-lg font-semibold">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-[#0d9511] text-white shadow-sm shadow-emerald-700/30">
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M9 15 15 9" />
            <path d="M11 6.5 13 4.5a4.2 4.2 0 0 1 6 6l-2 2" />
            <path d="M13 17.5l-2 2a4.2 4.2 0 0 1-6-6l2-2" />
          </svg>
        </span>
        {t("home.chainTitle")}
      </h3>
      <ol className="mt-4 flex flex-wrap items-center gap-1.5">
        {steps.map((s, i) => (
          <li key={i} className="flex items-center gap-1.5">
            <span
              className={`whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${
                i === steps.length - 1 ? "bg-emerald-100 text-emerald-800" : i === 0 ? "bg-indigo-50 text-indigo-800" : "bg-stone-100 text-stone-700"
              }`}
            >
              {s}
            </span>
            {i < steps.length - 1 && <span className="text-xs text-stone-400" aria-hidden>→</span>}
          </li>
        ))}
      </ol>
      <p className="mt-4 flex-1 text-sm leading-relaxed text-stone-600">{t("home.chainText")}</p>
      <Link
        href={user ? `/users/${user.id}/chain` : "/login?next=/items/new"}
        className="mt-4 inline-flex w-fit items-center gap-1.5 text-sm font-semibold text-[#0a7a0e] hover:underline"
      >
        {user ? t("home.chainSee") : t("home.chainStart")} →
      </Link>
    </div>
  );
}

/** Telegram каналимиз: «Янгиликлар» ва обуна бўлиш (канал созланган бўлса). */
function ChannelBanner() {
  const { t } = useI18n();
  const channel = useTelegramChannel();
  if (!channel) return null;
  return (
    <section className="mb-12 flex flex-col items-start gap-4 rounded-2xl bg-gradient-to-br from-sky-500 to-sky-600 p-5 text-white shadow-md sm:flex-row sm:items-center sm:justify-between sm:p-6">
      <div>
        <h2 className="text-xl font-bold">{t("news.channel")}</h2>
        <p className="mt-1 text-white/85">{t("news.subtitle")}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Link href="/news" className="rounded-xl bg-white/15 px-4 py-2 font-semibold text-white ring-1 ring-white/40 transition hover:bg-white/25">
          {t("news.title")}
        </Link>
        <a
          href={channelUrl(channel)}
          target="_blank"
          rel="noopener noreferrer"
          className="rounded-xl bg-white px-4 py-2 font-semibold text-sky-700 shadow transition hover:-translate-y-0.5"
        >
          {t("news.subscribe")}
        </a>
      </div>
    </section>
  );
}

export function HomeView({ initial }: { initial: Page<Item> | null }) {
  const { t } = useI18n();
  return (
    <>
      <Hero />
      {/* Қидирув қора банердан кейиноқ туради: сайтга кирган одамнинг кўзи биринчи унга тушсин. */}
      <section id="feed" className="mb-14 scroll-mt-3">
        <Feed initial={initial} title={t("home.latest")} />
      </section>
      <HowItWorks />
      <ChannelBanner />
      <section className="mb-12 grid gap-4 md:grid-cols-2">
        <ChainExplainer />
        <SafetyTips />
      </section>
    </>
  );
}
