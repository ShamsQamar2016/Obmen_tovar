"use client";

import type { Item, Page } from "@obmen/shared";
import Link from "next/link";
import villa from "@/art/film-villa.webp";
import wire from "@/art/wire-story.webp";
import { Feed } from "@/components/Feed";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { FilmHero } from "./FilmHero";
import { UltraShell, type Skin } from "./Shell";
import { WireHero } from "./WireHero";

/** Скрепкадан уйгача: Кайл Макдональд ҳикояси ва ўз занжирингизни бошлаш. */
function Story({ skin }: { skin: Skin }) {
  const { t } = useI18n();
  const { user } = useAuth();
  const night = skin === "night";
  const [story] = t("home.heroText").split(/(?<=[.。])\s*/);
  return (
    <section id="story" className={`mt-20 overflow-hidden sm:mt-28 ${night ? "bleed" : "rounded-[32px]"} relative ${night ? "text-[#fff]" : "bg-[linear-gradient(180deg,#4d9ccd_0,#a5cde3_55%,#dfe8ed_100%)] text-ink"}`}>
      <div className={`mx-auto max-w-6xl lg:grid lg:grid-cols-2 lg:items-center ${night ? "px-4" : "px-5 sm:px-10"}`}>
        <div className="relative z-10 pt-14 lg:py-24">
          <h2 className="u-title text-[2.1rem] sm:text-5xl">{t("home.pathTitle")}</h2>
          <p className={`mt-4 max-w-lg leading-relaxed sm:text-lg ${night ? "font-light text-[#fff]/90" : "text-ink/85"}`}>{story}</p>
          <Link href={user ? `/users/${user.id}/chain` : "/login?next=/items/new"} className={`u-btn mt-7 ${night ? "u-btn-line" : "u-btn-main"}`}>
            {user ? t("home.chainSee") : t("home.chainStart")}
          </Link>
        </div>
        {night ? (
          <div className="relative mx-auto mt-4 aspect-square w-full max-w-[560px] lg:mt-0">
            {/* Уфқ сим турган полга айнан тушади. */}
            <div className="absolute -inset-x-[100vw] bottom-[24%] h-[640px] bg-[radial-gradient(420px_120px_at_50%_100%,rgb(240_160_90/.55),transparent),linear-gradient(0deg,#e39a58_0,#3f6a55_90px,#0a3b3a_300px,#0a1113_640px)]" />
            <div className="absolute -inset-x-[100vw] top-[76%] h-[420px] bg-[linear-gradient(180deg,#1b1712,#0a1113_200px)]" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={wire.src} alt="" loading="lazy" decoding="async" className="relative h-full w-full" />
          </div>
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={villa.src} alt="" loading="lazy" decoding="async" className="-mx-5 mt-2 w-[calc(100%+2.5rem)] max-w-none sm:mx-0 sm:w-full" />
        )}
      </div>
    </section>
  );
}

function Steps({ skin }: { skin: Skin }) {
  const { t } = useI18n();
  const night = skin === "night";
  return (
    <section id="how" className="mt-20 sm:mt-28">
      <h2 className="u-title text-[2.1rem] sm:text-5xl">{t("home.howTitle")}</h2>
      <ol className="mt-8 grid gap-8 md:grid-cols-3 md:gap-10">
        {([1, 2, 3] as const).map((n) => (
          <li key={n} className="flex gap-5 md:block">
            <span className={`w-9 shrink-0 text-5xl leading-none ${night ? "font-extralight text-[var(--u-accent)]" : "font-semibold text-brand"}`}>{n}</span>
            <div className="md:mt-5">
              <h3 className={`text-xl leading-snug ${night ? "font-normal" : "font-semibold"}`}>{t(`home.how${n}Title`)}</h3>
              <p className={`mt-1.5 max-w-prose leading-relaxed ${night ? "font-light text-stone-600" : "text-ink/75"}`}>{t(`home.how${n}Text`)}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Safety({ skin }: { skin: Skin }) {
  const { t } = useI18n();
  const night = skin === "night";
  return (
    <section className="mt-20 sm:mt-28">
      <h2 className="u-title text-[2.1rem] sm:text-5xl">{t("safety.title")}</h2>
      <ul className={`mt-6 grid gap-x-12 md:grid-cols-2 ${night ? "font-light text-stone-700" : "text-ink/85"}`}>
        {([1, 2, 3, 4] as const).map((n) => (
          <li key={n} className={`border-t py-4 leading-relaxed ${night ? "border-[#223135]" : "border-[#cfdbe2]"}`}>
            {t(`safety.${n}`).replace(/\p{Extended_Pictographic}\s?/gu, "")}
          </li>
        ))}
      </ul>
    </section>
  );
}

export function UltraHome({ skin, initial }: { skin: Skin; initial: Page<Item> | null }) {
  return (
    <UltraShell skin={skin}>
      {skin === "night" ? <WireHero /> : <FilmHero />}
      <section id="feed" className={`relative scroll-mt-3 ${skin === "night" ? "mt-6 lg:-mt-24" : "-mt-5 lg:-mt-24"}`}>
        <Feed initial={initial} skin={skin} />
      </section>
      <Story skin={skin} />
      <Steps skin={skin} />
      <Safety skin={skin} />
    </UltraShell>
  );
}
