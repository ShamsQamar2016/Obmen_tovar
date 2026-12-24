"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import clip from "@/art/wire-clip.webp";
import house from "@/art/wire-house.webp";
import { plain } from "@/lib/art";
import { useI18n } from "@/lib/i18n";

/** Телефон қизимасин: секундига 30 кадр, бармоқ текканда 60. */
const CALM = 1000 / 30;

/**
 * Биринчи намуна баннери: битта пўлат сим секин айланади, олдидан скрепка, ёнидан уй бўлиб кўринади.
 * 3D юклангунча (ёки 3D ишламайдиган қурилмада) шу саҳнанинг тайёр расмлари туради.
 */
export function WireHero() {
  const { t } = useI18n();
  const host = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const from = useRef<HTMLSpanElement>(null);
  const to = useRef<HTMLSpanElement>(null);
  const goods = t("scene.goods").split("|");

  useEffect(() => {
    let dead = false;
    let raf = 0;
    let cleanup = () => {};
    const box = host.current!;
    const canvas = canvasRef.current!;
    async function start() {
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      if (!document.createElement("canvas").getContext("webgl2")) return void (box.dataset.still = "true");
      const [{ WebGLRenderer }, { WireScene }] = await Promise.all([import("three"), import("@/scene/wireScene")]);
      if (dead) return;
      let renderer: InstanceType<typeof WebGLRenderer>;
      try {
        renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
      } catch {
        return void (box.dataset.still = "true");
      }
      const scene = new WireScene(renderer);
      let quality = 1;
      const fit = () => {
        const w = Math.max(1, box.clientWidth);
        const h = Math.max(1, box.clientHeight);
        renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2.5, Math.sqrt(2.2e6 / (w * h))) * quality);
        renderer.setSize(w, h, false);
        scene.fit(w, h);
        scene.render();
      };
      let visible = true;
      let last = 0;
      let drawn = 0;
      let active = 0;
      let slow = 0;
      let frames = 0;
      const tick = (now: number) => {
        raf = 0;
        if (dead || !visible || document.hidden) return;
        const raw = last ? now - last : 16;
        last = now;
        raf = requestAnimationFrame(tick);
        if (now < active || now - drawn >= CALM - 2) {
          scene.update(Math.min(drawn ? (now - drawn) / 1000 : 1 / 60, 0.06));
          scene.render();
          drawn = now;
          const k = scene.house;
          if (from.current) from.current.style.opacity = String(1 - 0.72 * k);
          if (to.current) to.current.style.opacity = String(0.28 + 0.72 * k);
        }
        if (++frames > 12 && raw > 34) slow++;
        if (frames > 70) {
          if (slow > 28 && quality > 0.55) {
            quality *= 0.75;
            fit();
          }
          frames = slow = 0;
        }
      };
      const go = () => {
        if (!raf && visible && !dead) {
          last = drawn = 0;
          raf = requestAnimationFrame(tick);
        }
      };
      const io = new IntersectionObserver(([e]) => {
        visible = e.isIntersecting;
        go();
      });
      io.observe(box);
      const ro = new ResizeObserver(fit);
      ro.observe(box);
      document.addEventListener("visibilitychange", go);

      // Бармоқ ёки сичқонча билан айлантириш (саҳифани тепага-пастга суриш бузилмайди).
      let x = 0;
      let at = 0;
      let down = false;
      const onDown = (e: PointerEvent) => {
        down = true;
        x = e.clientX;
        at = e.timeStamp;
      };
      const onMove = (e: PointerEvent) => {
        if (!down) return;
        scene.spinBy(((e.clientX - x) / box.clientWidth) * 4.2, Math.max(0.008, (e.timeStamp - at) / 1000));
        x = e.clientX;
        at = e.timeStamp;
        active = performance.now() + 1500;
        go();
      };
      const onUp = () => (down = false);
      box.addEventListener("pointerdown", onDown);
      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
      window.addEventListener("pointercancel", onUp);
      fit();
      box.dataset.on = "true";
      go();
      cleanup = () => {
        io.disconnect();
        ro.disconnect();
        document.removeEventListener("visibilitychange", go);
        box.removeEventListener("pointerdown", onDown);
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        window.removeEventListener("pointercancel", onUp);
        scene.dispose();
      };
    }
    // Аввал саҳифа ўзи тўлиқ чиқсин.
    const boot = () => void start();
    if (document.readyState === "complete") boot();
    else window.addEventListener("load", boot, { once: true });
    return () => {
      dead = true;
      cancelAnimationFrame(raf);
      window.removeEventListener("load", boot);
      cleanup();
    };
  }, []);

  return (
    <section className="bleed relative -mt-6 text-[#fff] sm:-mt-8">
      <div className="u-dusk pointer-events-none absolute inset-x-0 top-0 h-[400px] lg:h-[680px]" />
      <div className="absolute inset-x-0 bottom-0 top-[400px] bg-ground lg:top-[680px]" />
      <div className="relative mx-auto max-w-6xl lg:grid lg:h-[680px] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:px-4">
        <div className="relative h-[400px] lg:order-2 lg:h-full">
          <div ref={host} className="u-wire absolute inset-0 cursor-grab touch-pan-y select-none active:cursor-grabbing" role="img" aria-label={`${goods[0]}, ${goods.at(-1)}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={clip.src} alt="" draggable={false} className="u-still u-still-a" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={house.src} alt="" draggable={false} loading="lazy" className="u-still u-still-b" />
            <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
          </div>
        </div>
        <div className="relative -mt-[62px] px-4 lg:mt-0 lg:self-center lg:px-0">
          <p className="mb-5 flex justify-between text-[15px] font-light lg:mb-8 lg:justify-start lg:gap-10" aria-hidden>
            <span ref={from}>{goods[0]}</span>
            <span ref={to}>{goods.at(-1)}</span>
          </p>
          <h1 className="u-title text-[clamp(2.05rem,10.2vw,2.9rem)] sm:text-6xl lg:text-[4.2rem]">{t("home.heroTitle")}</h1>
          <p className="mt-3 max-w-md text-[15px] font-light leading-relaxed text-[#fff]/80 lg:mt-6 lg:text-lg">{plain(t("home.heroShortText"))}</p>
          <div className="mt-5 lg:mt-9">
            <Link href="/items/new" className="u-btn u-btn-main w-full sm:w-auto">
              {plain(t("home.ctaPost"))}
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
