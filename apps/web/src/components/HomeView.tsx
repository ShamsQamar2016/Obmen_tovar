"use client";

import type { Item, Page } from "@obmen/shared";
import Link from "next/link";
import bicycle from "@/art/chain-bicycle.webp";
import car from "@/art/chain-car.webp";
import guitar from "@/art/chain-guitar.webp";
import headphones from "@/art/chain-headphones.webp";
import house from "@/art/chain-house.webp";
import laptop from "@/art/chain-laptop.webp";
import paperclip from "@/art/chain-paperclip.webp";
import teapot from "@/art/chain-teapot.webp";
import { Art } from "@/components/Art";
import { Feed } from "@/components/Feed";
import { Hero } from "@/components/Hero";
import { SafetyTips } from "@/components/SafetyTips";
import { useAuth } from "@/lib/auth";
import { channelUrl, useTelegramChannel } from "@/lib/channel";
import { useI18n } from "@/lib/i18n";

const PATH = [paperclip, teapot, headphones, guitar, bicycle, laptop, car, house];

function HowItWorks() {
  const { t } = useI18n();
  const steps = [
    { art: "camera", title: t("home.how1Title"), text: t("home.how1Text") },
    { art: "swap", title: t("home.how2Title"), text: t("home.how2Text") },
    { art: "transport", title: t("home.how3Title"), text: t("home.how3Text") },
  ];
  return (
    <section className="mb-16">
      <h2 className="display mb-6 text-[1.75rem] sm:text-4xl">{t("home.howTitle")}</h2>
      <ol className="grid gap-x-8 gap-y-7 md:grid-cols-3">
        {steps.map((s) => (
          <li key={s.art} className="flex gap-4 md:block">
            <span className="podium podium-sun flex h-[92px] w-[104px] shrink-0 justify-center pb-3 sm:h-[116px] sm:w-[136px]">
              <Art id={s.art} className="h-20 w-20 sm:h-[104px] sm:w-[104px]" />
            </span>
            <div className="min-w-0 md:mt-6">
              <h3 className="display text-[1.3rem]">{s.title}</h3>
              <p className="mt-1.5 max-w-prose leading-relaxed text-ink/80">{s.text}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** Скрепкадан уйгача: саҳнадаги занжирнинг ҳаммаси бир қаторда ва ўз занжирингизга ҳавола. */
function ChainPath() {
  const { t } = useI18n();
  const { user } = useAuth();
  const names = t("scene.goods").split("|");
  // Биринчи гап — Кайл Макдональд ҳикояси, қолгани — бошлашга чақириқ.
  const [story, ...rest] = t("home.heroText").split(/(?<=[.。])\s*/);
  return (
    <section className="bleed stage mb-16 overflow-hidden py-12 text-white sm:py-16">
      <div className="mx-auto max-w-6xl px-4">
        <h2 className="display text-[2.15rem] sm:text-[3.4rem]">{t("home.pathTitle")}</h2>
        <p className="mt-3 max-w-2xl text-lg leading-relaxed text-white">{story}</p>
      </div>
      <ol className="mx-auto mt-6 flex max-w-6xl snap-x items-end gap-1 overflow-x-auto px-4 pb-4 [scrollbar-width:none] sm:mt-8 lg:justify-between [&::-webkit-scrollbar]:hidden">
        {PATH.map((p, i) => (
          <li key={i} className="flex shrink-0 snap-center flex-col items-center gap-3" style={{ width: 92 + i * 9 }}>
            <span className={`podium flex w-full justify-center pb-[9%] ${i === PATH.length - 1 ? "podium-sun" : ""}`} style={i < PATH.length - 1 ? ({ "--podium": "#2fbf3f", "--podium-side": "#0b6417" } as React.CSSProperties) : undefined}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.src} alt="" width={320} height={320} loading="lazy" decoding="async" className="w-[88%]" />
            </span>
            <span className="display text-center text-[0.95rem]">{names[i]}</span>
          </li>
        ))}
      </ol>
      <div className="mx-auto mt-5 max-w-6xl px-4">
        <p className="max-w-2xl leading-relaxed text-white">{rest.join(" ")}</p>
        <div className="mt-6 flex flex-col items-start gap-4 sm:flex-row sm:items-center">
          <Link href={user ? `/users/${user.id}/chain` : "/login?next=/items/new"} className="btn-sun shrink-0">
            {user ? t("home.chainSee") : t("home.chainStart")}
          </Link>
          <p className="max-w-xl text-sm leading-relaxed text-white/90">{t("home.chainText")}</p>
        </div>
      </div>
    </section>
  );
}

/** Telegram каналимиз: «Янгиликлар» ва обуна бўлиш (канал созланган бўлса). */
function ChannelBanner() {
  const { t } = useI18n();
  const channel = useTelegramChannel();
  if (!channel) return null;
  return (
    <section className="mb-16 flex flex-col items-start gap-5 rounded-2xl bg-[#1b7fc4] p-6 text-white sm:flex-row sm:items-center sm:justify-between sm:p-8">
      <div>
        <h2 className="display text-[1.5rem] sm:text-[1.9rem]">{t("news.channel")}</h2>
        <p className="mt-1.5 text-white">{t("news.subtitle")}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Link href="/news" className="rounded-xl px-4 py-2.5 font-semibold text-white ring-1 ring-white/40 transition hover:bg-white/25">
          {t("news.title")}
        </Link>
        <a
          href={channelUrl(channel)}
          target="_blank"
          rel="noopener noreferrer"
          className="rounded-xl bg-white px-4 py-2.5 font-semibold text-[#0f5f98] transition hover:bg-sky-50"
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
      {/* Қидирув баннернинг пастки четига чиқиб туради: сайтга кирган одамнинг кўзи биринчи унга тушсин. */}
      <section id="feed" className="relative z-10 -mt-8 mb-16 scroll-mt-3 lg:-mt-12">
        <Feed initial={initial} title={t("home.latest")} />
      </section>
      <HowItWorks />
      <ChainPath />
      <ChannelBanner />
      <SafetyTips />
    </>
  );
}
