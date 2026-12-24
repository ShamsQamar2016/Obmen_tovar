"use client";

import { PhotoGesture } from "@obmen/shared";
import { useEffect, useRef, useState, type PointerEvent as RPointerEvent } from "react";
import { haptic } from "@/lib/haptics";
import { useI18n } from "@/lib/i18n";

/**
 * Расмни бутун экранда кўриш. Телефонда: икки бармоқ ёки икки марта босиш катталаштиради, бармоқ расмни ўзи юрган
 * томонга суради, оддий ўлчамда ёнга суриш варақлайди. Компьютерда: босиш ёки ғилдирак, ушлаб суриш, ‹ › ва ўқлар.
 * Esc ёки ✕ ёпади. Ҳисоб-китоб: @obmen/shared photo-zoom.
 */
export function PhotoViewer({ photos, index, title, onClose }: { photos: string[]; index: number; title: string; onClose: (i: number) => void }) {
  const { t } = useI18n();
  const [i, setI] = useState(index);
  const [zoomed, setZoomed] = useState(false);
  const [touch, setTouch] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const img = useRef<HTMLImageElement>(null);
  const gesture = useRef<PhotoGesture>(null);
  gesture.current ??= new PhotoGesture(() => ({
    w: stage.current?.clientWidth ?? 0,
    h: stage.current?.clientHeight ?? 0,
    iw: img.current?.naturalWidth ?? 0,
    ih: img.current?.naturalHeight ?? 0,
  }));
  const g = gesture.current;

  // Ҳаракат давомида React'ни қайта чизмаймиз: силлиқ бўлиши учун жойи тўғридан-тўғри ёзилади.
  const paint = (smooth: boolean) => {
    const el = img.current;
    if (!el) return;
    const { s, x, y } = g.view;
    el.style.transition = smooth ? "transform .22s cubic-bezier(.2,.8,.2,1)" : "none";
    el.style.transform = `translate3d(${x}px, ${y}px, 0) scale(${s})`;
    setZoomed(g.zoomed);
  };
  const go = (d: number) => {
    if (photos.length < 2) return paint(true);
    g.reset();
    paint(false);
    setI((x) => (x + d + photos.length) % photos.length);
  };

  const latest = useRef({ close: () => {}, go });
  latest.current = { close: () => onClose(i), go };
  useEffect(() => {
    setTouch(matchMedia("(pointer: coarse)").matches);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") latest.current.close();
      if (e.key === "ArrowRight") latest.current.go(1);
      if (e.key === "ArrowLeft") latest.current.go(-1);
    };
    const refit = () => {
      g.reset();
      paint(false);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", refit);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", refit);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Саҳна марказидан ҳисобланган нуқта. */
  const at = (e: { clientX: number; clientY: number }): [number, number] => {
    const r = stage.current!.getBoundingClientRect();
    return [e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2];
  };
  const onUp = (e: RPointerEvent) => {
    const before = g.view.s;
    const action = g.up(e.pointerId, ...at(e), e.timeStamp, e.pointerType === "mouse");
    if (action) {
      go(action === "next" ? 1 : -1);
      return;
    }
    if (!g.active && g.view.s !== before) haptic.tap();
    paint(!g.active);
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-black" role="dialog" aria-modal="true" aria-label={title}>
      <div className="flex items-center justify-between px-4 py-3 pt-[calc(0.75rem+env(safe-area-inset-top))] text-white">
        <span className="text-sm font-semibold">{photos.length > 1 ? `${i + 1} / ${photos.length}` : ""}</span>
        <button type="button" onClick={() => onClose(i)} className="flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-xl hover:bg-white/25" aria-label={t("common.close")}>✕</button>
      </div>
      <div className="relative min-h-0 flex-1 overflow-hidden">
        <div
          ref={stage}
          className={`h-full w-full touch-none select-none ${zoomed ? "cursor-grab active:cursor-grabbing" : "cursor-zoom-in"}`}
          onPointerDown={(e) => {
            if (e.pointerType === "mouse" && e.button !== 0) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            g.down(e.pointerId, ...at(e), e.timeStamp);
          }}
          onPointerMove={(e) => {
            if (!g.active) return;
            g.move(e.pointerId, ...at(e));
            paint(false);
          }}
          onPointerUp={onUp}
          onPointerCancel={(e) => {
            g.cancel(e.pointerId);
            paint(true);
          }}
          onWheel={(e) => {
            g.wheel(e.deltaY, ...at(e));
            paint(false);
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img ref={img} key={photos[i]} src={photos[i]} alt={title} draggable={false} className="pointer-events-none h-full w-full object-contain will-change-transform" />
        </div>
        {photos.length > 1 && !zoomed && (
          <>
            <button type="button" onClick={() => go(-1)} className="absolute left-2 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 text-2xl text-white hover:bg-white/25" aria-label="‹">‹</button>
            <button type="button" onClick={() => go(1)} className="absolute right-2 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 text-2xl text-white hover:bg-white/25" aria-label="›">›</button>
          </>
        )}
      </div>
      <p className="px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] text-center text-sm text-white/70">{t(touch ? "photo.zoomHint" : "photo.zoomHintWeb")}</p>
    </div>
  );
}
