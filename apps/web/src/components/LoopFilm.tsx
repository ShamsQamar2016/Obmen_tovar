"use client";

import { useEffect, useRef } from "react";

/**
 * Овозсиз, чексиз айланадиган қисқа видео: буюмлар Blender'да олдиндан чизилган, шунинг учун оддий телефонда ҳам
 * бир хил силлиқ айланади. Экрандан чиқса тўхтайди. Ҳаракат камайтирилган бўлса, тайёр расм қолади.
 */
export function LoopFilm({ name, poster, label, width, height, className = "" }: { name: string; poster: string; label: string; width: number; height: number; className?: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const v = ref.current!;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    v.muted = true;
    const io = new IntersectionObserver(([e]) => (e.isIntersecting ? void v.play().catch(() => {}) : v.pause()), { rootMargin: "120px" });
    io.observe(v);
    // Тежаш режимида ўзи бошланмаса, биринчи тегишда бошланади.
    const kick = () => v.paused && void v.play().catch(() => {});
    window.addEventListener("pointerdown", kick, { once: true, passive: true });
    return () => {
      io.disconnect();
      window.removeEventListener("pointerdown", kick);
    };
  }, []);
  return (
    <div className={`film-stage film-${name} relative ${className}`}>
      {/* Орқа фон видеонинг ўз рангларида бутун энга чўзилади: видеонинг чети кўринмайди. */}
      <i aria-hidden />
      <video ref={ref} className="film relative block w-full" poster={poster} width={width} height={height} muted loop playsInline preload="metadata" role="img" aria-label={label}>
        <source src={`/film/${name}.webm`} type="video/webm" />
        <source src={`/film/${name}.mp4`} type="video/mp4" />
      </video>
    </div>
  );
}
