"use client";

import type { Item, Page } from "@obmen/shared";
import Link from "next/link";
import camera from "@/art/cut-camera.webp";
import swap from "@/art/cut-swap.webp";
import villa from "@/art/cut-villa.webp";
import heroPoster from "@/art/film-hero.webp";
import clipPoster from "@/art/film-clip.webp";
import { Feed } from "@/components/Feed";
import { LoopFilm } from "@/components/LoopFilm";
import { SafetyTips } from "@/components/SafetyTips";
import { plain } from "@/lib/art";
import { useAuth } from "@/lib/auth";
import { channelUrl, useTelegramChannel } from "@/lib/channel";
import { useI18n } from "@/lib/i18n";
import { freeHref } from "@/lib/links";

/** Бош саҳифа баннери: фотоаппарат, скрепка, қулоқчин ва велосипед ўз ўқида секин айланади. */
function Hero() {
  const { t } = useI18n();
  return (
    <section className="bleed daylight -mt-6 pb-10 sm:-mt-8 lg:pb-20">
      <div className="mx-auto max-w-6xl lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] lg:items-center lg:px-4">
        <div className="relative z-10 px-4 pt-5 text-center sm:pt-12 lg:px-0 lg:pt-0 lg:text-left">
          <h1 className="display text-balance text-[clamp(2.1rem,10.4vw,3rem)] sm:text-6xl xl:text-[4.1rem]">{t("home.heroTitle")}</h1>
          {/* «...ёки бир-бирингизга совға қилинг»: текин буюмлар саҳифасига ҳавола (Google ҳам шу орқали топади). */}
          <Link href={freeHref("")} className="mt-2.5 inline-block text-[1.02rem] underline decoration-ink/35 underline-offset-4 hover:decoration-ink sm:mt-4 sm:text-xl">
            {plain(t("home.heroGift"))}
          </Link>
          <div className="mt-9 hidden lg:block">
            <Link href="/items/new" className="btn-primary h-[54px] px-7 text-[17px]">
              {plain(t("home.ctaPost"))}
            </Link>
          </div>
        </div>
        <div className="relative -mt-3 lg:mt-0">
          <LoopFilm name="hero" poster={heroPoster.src} width={720} height={600} label={t("scene.hero")} />
          <div className="relative z-10 -mt-9 px-4 text-center lg:hidden">
            <Link href="/items/new" className="btn-primary h-[52px] w-full text-[16px] sm:w-auto sm:px-8">
              {plain(t("home.ctaPost"))}
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

function HowItWorks() {
  const { t } = useI18n();
  const steps = [
    { img: camera, title: t("home.how1Title"), text: t("home.how1Text"), sky: "bg-[linear-gradient(180deg,#8cc0de,#e3ecf0)]" },
    { img: swap, title: t("home.how2Title"), text: t("home.how2Text"), sky: "bg-[linear-gradient(180deg,#a9cbb8,#e6eeea)]" },
    { img: villa, title: t("home.how3Title"), text: t("home.how3Text"), sky: "bg-[linear-gradient(180deg,#e2bd95,#f3eae0)]" },
  ];
  return (
    <section id="how" className="mt-20 scroll-mt-20 sm:mt-28">
      <h2 className="display text-[2rem] sm:text-5xl">{t("home.howTitle")}</h2>
      <ol className="no-bar -mx-4 mt-6 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 sm:mt-9 md:mx-0 md:grid md:grid-cols-3 md:gap-5 md:overflow-visible md:px-0">
        {steps.map((s, i) => (
          <li key={i} className="w-[82vw] max-w-[340px] shrink-0 snap-center md:w-auto md:max-w-none">
            <div className={`overflow-hidden rounded-[26px] ${s.sky}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={s.img.src} alt="" width={640} height={520} loading="lazy" decoding="async" className="rise block w-full" />
            </div>
            <h3 className="display mt-4 text-[1.35rem]">
              {i + 1}. {s.title}
            </h3>
            <p className="mt-1.5 max-w-prose leading-relaxed text-ink/75">{s.text}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** Скрепкадан уйгача: битта пўлат сим айланганда скрепкадан уйга айланади. Кайл Макдональд ҳикояси ва ўз занжирингиз. */
function Story() {
  const { t } = useI18n();
  const { user } = useAuth();
  const [story, ...rest] = t("home.heroText").split(/(?<=[.。])\s*/);
  return (
    <section className="mt-20 overflow-hidden rounded-[32px] bg-[linear-gradient(180deg,#5ba6d4_0,#a9cfe4_55%,#e3ecf0_100%)] sm:mt-28 lg:grid lg:grid-cols-2 lg:items-center">
      <div className="px-6 pt-10 sm:px-12 lg:py-16">
        <h2 className="display text-[2rem] sm:text-5xl">{t("home.pathTitle")}</h2>
        <p className="mt-4 max-w-lg leading-relaxed text-ink/90 sm:text-lg">{story}</p>
        <p className="mt-2 max-w-lg leading-relaxed text-ink/80">{rest.join(" ")}</p>
        <Link href={user ? `/users/${user.id}/chain` : "/login?next=/items/new"} className="btn-primary mt-6 h-[50px]">
          {user ? t("home.chainSee") : t("home.chainStart")}
        </Link>
      </div>
      <LoopFilm name="clip" poster={clipPoster.src} width={600} height={560} label={t("home.pathTitle")} className="mx-auto max-w-[520px]" />
    </section>
  );
}

/** Telegram каналимиз: «Янгиликлар» ва обуна бўлиш (канал созланган бўлса). */
function ChannelBanner() {
  const { t } = useI18n();
  const channel = useTelegramChannel();
  if (!channel) return null;
  return (
    <section className="mt-20 flex flex-col items-start gap-5 rounded-[26px] bg-ink p-6 text-white sm:mt-28 sm:flex-row sm:items-center sm:justify-between sm:p-9">
      <div>
        <h2 className="display text-[1.5rem] sm:text-[1.9rem]">{plain(t("news.channel"))}</h2>
        <p className="mt-1.5 text-white/80">{t("news.subtitle")}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Link href="/news" className="rounded-full px-5 py-2.5 font-semibold ring-1 ring-white/40 transition hover:bg-white/15">
          {t("news.title")}
        </Link>
        <a href={channelUrl(channel)} target="_blank" rel="noopener noreferrer" className="rounded-full bg-white px-5 py-2.5 font-semibold text-ink transition hover:bg-pad">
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
      <section id="feed" className="relative z-10 -mt-5 scroll-mt-3 lg:-mt-14">
        <Feed initial={initial} title={t("home.latest")} />
      </section>
      <HowItWorks />
      <Story />
      <ChannelBanner />
      <SafetyTips />
    </>
  );
}
