"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { SwapStage, type SwapStageApi } from "@/components/SwapStage";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { freeHref } from "@/lib/links";

/*
 * Бош саҳифа баннери: алмашувнинг ўзи. Айланма супада иккита буюм, тугма босилса — жой алмашади,
 * ҳар алмашувда буюм каттароғига айланади: скрепкадан уйгача.
 */
export function Hero() {
  const { user } = useAuth();
  const { t } = useI18n();
  const area = useRef<HTMLElement>(null);
  const [stage, setStage] = useState<SwapStageApi>({ step: 0, busy: false });
  const next = useRef<() => void>(() => {});
  const goods = t("scene.goods").split("|");
  const done = stage.step >= goods.length - 1;

  return (
    <section ref={area} className="bleed stage relative isolate -mt-6 overflow-hidden text-white sm:-mt-8">
      <div className="mx-auto grid max-w-6xl items-center gap-x-6 px-4 pb-16 pt-6 sm:pt-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:pb-24 lg:pt-8">
        <div className="relative z-10 min-w-0 lg:col-start-1 lg:row-start-1 lg:self-end">
          <h1 className="display text-balance text-[clamp(2.4rem,12.6vw,3.6rem)] sm:text-[4.4rem] lg:text-[3.9rem] xl:text-[4.6rem]">{t("home.heroTitle")}</h1>
          {/* «...ёки бир-бирингизга совға қилинг»: текин буюмлар саҳифасига ҳавола (Google ҳам шу орқали топади). */}
          <Link href={freeHref("")} className="mt-2 inline-block text-[1.05rem] font-bold min-[380px]:text-lg text-sun underline decoration-sun/40 decoration-2 underline-offset-4 hover:decoration-sun sm:mt-4 sm:text-2xl">
            {t("home.heroGift")}
          </Link>
        </div>

        <div className="relative mt-1 min-w-0 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:mt-0">
          <div className="mx-auto max-w-[400px] sm:max-w-[520px] lg:max-w-none">
            <SwapStage area={area} alt={t("scene.alt")} onState={setStage} nextRef={next} />
            {/* Чапда — сизники, ўнгда — эвазига; ўртадаги тугма супанинг олдида туради. */}
            <div className="relative z-10 -mt-[13%] grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-end gap-1 sm:-mt-[12%] sm:gap-2">
              <p className="min-w-0 text-center" aria-live="polite">
                <span className="block text-sm text-white/85">{t("scene.mine")}</span>
                <span className="display block whitespace-nowrap text-[clamp(0.9rem,4.3vw,1.2rem)] sm:text-2xl">{goods[stage.step]}</span>
              </p>
              <button
                type="button"
                onClick={() => next.current()}
                aria-disabled={stage.busy}
                className="mb-5 flex h-[52px] items-center gap-2 rounded-full bg-ink px-4 text-[15px] min-[380px]:px-5 font-bold text-white shadow-[0_4px_0_#000a03] transition active:translate-y-[3px] active:shadow-[0_1px_0_#000a03] hover:bg-[#123a1a] sm:mb-7 sm:h-14 sm:gap-2.5 sm:px-6 sm:text-lg"
              >
                <SwapIcon turn={stage.step * 180 + (stage.busy ? 180 : 0)} />
                {t(done ? "scene.again" : "scene.swap")}
              </button>
              <p className="min-w-0 text-center">
                {done ? (
                  <span className="display block text-balance text-[1.05rem] text-sun sm:text-2xl">{t("scene.done")}</span>
                ) : (
                  <>
                    <span className="block text-sm text-white/85">{t("scene.offer")}</span>
                    <span className="display block whitespace-nowrap text-[clamp(0.9rem,4.3vw,1.2rem)] sm:text-2xl">{goods[stage.step + 1]}</span>
                  </>
                )}
              </p>
            </div>
          </div>
        </div>

        <div className="relative z-10 mt-5 min-w-0 lg:col-start-1 lg:row-start-2 lg:mt-6 lg:self-start">
          <p className="hidden max-w-md text-lg leading-relaxed text-white lg:block">{t("home.heroShortText")}</p>
          <div className="grid grid-cols-2 gap-3 sm:flex lg:mt-7">
            <Link href={user ? "/items/new" : "/login?next=/items/new"} className="btn-sun !px-3 text-center leading-tight sm:!px-6">
              {t("home.ctaPost")}
            </Link>
            <Link
              href="/download"
              title={t("home.ctaApp")}
              className="inline-flex items-center justify-center rounded-xl px-3 py-3 text-center font-semibold leading-tight text-white ring-2 ring-inset ring-white/45 transition hover:bg-white/10 hover:ring-white sm:px-6"
            >
              {t("dl.navBig")}
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

function SwapIcon({ turn }: { turn: number }) {
  return (
    <svg viewBox="0 0 24 24" className="h-6 w-6 text-sun transition-transform duration-[1100ms] ease-in-out" style={{ transform: `rotate(${turn}deg)` }} fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M4 9.5A8 8 0 0 1 18.5 7M19 3v4.5h-4.5" />
      <path d="M20 14.5A8 8 0 0 1 5.5 17M5 21v-4.5h4.5" />
    </svg>
  );
}
