"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import poster from "@/art/film-poster.webp";
import { plain } from "@/lib/art";
import { useI18n } from "@/lib/i18n";

/**
 * Иккинчи намуна баннери: ҳақиқийдек буюмлар айланма майдонда бирин-кетин олдинга чиқади.
 * Ҳаракат олдиндан чизилган қисқа видео (овозсиз), шунинг учун оддий телефонда ҳам бир хил силлиқ.
 */
export function FilmHero() {
  const { t } = useI18n();
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const v = ref.current!;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    v.muted = true;
    // Экрандан чиқса тўхтайди.
    const io = new IntersectionObserver(([e]) => (e.isIntersecting ? void v.play().catch(() => {}) : v.pause()));
    io.observe(v);
    return () => io.disconnect();
  }, []);
  return (
    <section className="bleed u-daylight relative -mt-6 pb-10 sm:-mt-8 lg:pb-16">
      <div className="mx-auto max-w-6xl lg:grid lg:min-h-[640px] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] lg:items-center lg:px-4 lg:pt-[72px]">
        <div className="relative z-10 px-4 pt-[76px] text-center sm:pt-24 lg:px-0 lg:pt-0 lg:text-left">
          <h1 className="u-title text-[clamp(2.1rem,10.6vw,3rem)] sm:text-6xl lg:text-[4.1rem]">{t("home.heroTitle")}</h1>
          <p className="mx-auto mt-3 max-w-sm text-[15px] leading-relaxed text-ink/80 lg:mx-0 lg:mt-6 lg:text-lg">{plain(t("home.heroShortText"))}</p>
          <Link href="/items/new" className="u-btn u-btn-main mt-9 !hidden lg:!inline-flex">
            {plain(t("home.ctaPost"))}
          </Link>
        </div>
        <div className="relative -mt-4 lg:-mr-10 lg:mt-0">
          <video ref={ref} className="u-film block aspect-[40/33] w-full object-cover" poster={poster.src} width={720} height={594} muted loop playsInline preload="metadata" aria-label={t("scene.goods").split("|").slice(1).join(", ")}>
            <source src="/film/almashuv.webm" type="video/webm" />
            <source src="/film/almashuv.mp4" type="video/mp4" />
          </video>
          <div className="relative z-10 -mt-14 px-4 text-center lg:hidden">
            <Link href="/items/new" className="u-btn u-btn-main w-full sm:w-auto">
              {plain(t("home.ctaPost"))}
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
