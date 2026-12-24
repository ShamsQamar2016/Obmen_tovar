"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import still from "@/art/stage.webp";
import type { SwapScene } from "@/scene/stage";

/** Саҳна кадрининг нисбати: тайёр расм ҳам, 3D ҳам шу кадрга тушади (scene/stage.ts → FRAME). */
const FRAME = 1.12;
/** Ўзи алмашиб кўрсатади: биринчиси ва кейингилари орасидаги вақт (мс). */
const FIRST = 1500;
const EVERY = 4200;

export interface SwapStageApi {
  step: number;
  live: boolean;
  busy: boolean;
  next: () => void;
}

/** Секин интернет, маълумот тежаш, камайтирилган ҳаракат ёки WebGL йўқ бўлса — тайёр расм қолади. */
function canRun3d(): boolean {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
  const net = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  if (net?.saveData || /(^|-)2g$/.test(net?.effectiveType ?? "")) return false;
  try {
    return !!document.createElement("canvas").getContext("webgl2");
  } catch {
    return false;
  }
}

/**
 * Бош саҳифадаги 3D алмашув саҳнаси. Аввал тайёр расм кўринади (тез очилади), саҳифа тўлиқ юклангач
 * three.js алоҳида бўлак бўлиб келади ва расм устига айнан мос тушади.
 * `area` — саҳна чизиладиган катта юза (баннер), `frame` қисми эса унинг ичидаги кадр.
 */
export function SwapStage({ area, alt, onState }: { area: React.RefObject<HTMLElement | null>; alt: string; onState: (s: SwapStageApi) => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<SwapScene | null>(null);
  const wake = useRef<() => void>(() => {});
  const touched = useRef(false);
  const [on, setOn] = useState(false);
  const report = useRef(onState);
  report.current = onState;

  const next = useCallback(() => {
    touched.current = true;
    const s = sceneRef.current;
    if (!s) return;
    if (!s.swap() && !s.state.busy) s.restart();
    wake.current();
  }, []);

  useEffect(() => {
    let dead = false;
    let raf = 0;
    let cleanup = () => {};

    async function start() {
      const canvas = canvasRef.current;
      const frame = frameRef.current;
      const host = area.current;
      if (dead || !canvas || !frame || !host || !canRun3d()) return;
      const [{ WebGLRenderer }, { SwapScene }] = await Promise.all([import("three"), import("@/scene/stage")]);
      if (dead) return;
      const small = Math.min(innerWidth, innerHeight) < 700;
      let renderer: InstanceType<typeof WebGLRenderer>;
      try {
        renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
      } catch {
        return;
      }
      const scene = new SwapScene(renderer, 0, small ? 1024 : 2048);
      sceneRef.current = scene;

      let quality = 1;
      const fit = () => {
        const h = host.getBoundingClientRect();
        const f = frame.getBoundingClientRect();
        const w = Math.max(1, Math.round(h.width));
        const hh = Math.max(1, Math.round(h.height));
        // Телефонда нуқталар сони чекланади: чиройли, лекин видеочип қизимасин.
        const cap = Math.sqrt((small ? 1.5e6 : 3.4e6) / (w * hh));
        renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2, cap) * quality);
        renderer.setSize(w, hh, false);
        scene.fit(w, hh, f.left - h.left, f.top - h.top, f.width, f.height);
        scene.render();
      };

      const send = () => report.current({ ...scene.state, live: true, next });
      scene.onChange = send;

      // Кўринмаса ёки анча вақт тегилмаса — чизиш тўхтайди (батарея тежалади).
      let visible = true;
      let last = 0;
      let idle = 0;
      let nextAuto = performance.now() + FIRST;
      let slow = 0;
      let frames = 0;
      const tick = (now: number) => {
        raf = 0;
        if (dead || !visible || document.hidden) return;
        const raw = last ? (now - last) / 1000 : 1 / 60;
        last = now;
        const dt = Math.min(raw, 0.05);
        idle += dt;
        if (!touched.current && now > nextAuto && scene.calm) {
          if (scene.swap()) idle = 0;
          nextAuto = now + EVERY;
        }
        scene.update(dt);
        scene.render();
        // Секин телефонда аниқликни туширамиз.
        frames++;
        if (frames > 12 && raw > 0.034) slow++;
        if (frames > 70) {
          if (slow > 28 && quality > 0.55) {
            quality *= 0.75;
            fit();
          }
          frames = slow = 0;
        }
        if (idle < 14 || !scene.calm) raf = requestAnimationFrame(tick);
        else last = 0;
      };
      const go = () => {
        idle = 0;
        if (!raf && visible && !dead) {
          last = 0;
          raf = requestAnimationFrame(tick);
        }
      };
      wake.current = go;

      const io = new IntersectionObserver(([e]) => {
        visible = e.isIntersecting;
        if (visible) {
          nextAuto = Math.max(nextAuto, performance.now() + 900);
          go();
        }
      });
      io.observe(frame);
      const ro = new ResizeObserver(() => {
        fit();
        go();
      });
      ro.observe(host);
      ro.observe(frame);

      const onVisible = () => !document.hidden && go();
      document.addEventListener("visibilitychange", onVisible);

      // Кейинги буюмни бўш пайтда тайёрлаб қўямиз.
      const idleCall = (cb: () => void) => ("requestIdleCallback" in window ? requestIdleCallback(cb, { timeout: 1500 }) : setTimeout(cb, 300));
      const warm = () => {
        if (!dead && scene.warm()) idleCall(warm);
      };
      idleCall(warm);
      const change = scene.onChange;
      scene.onChange = (s) => {
        change?.(s);
        if (!s.busy) idleCall(warm);
      };

      // Сичқонча ҳаракатига қараб камера салгина бурилади; буюмни суриб айлантириш мумкин.
      let down: { x: number; y: number; lastX: number; t: number; moved: boolean } | null = null;
      const onMove = (e: PointerEvent) => {
        if (e.pointerType === "mouse") {
          const r = host.getBoundingClientRect();
          scene.look.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2);
          go();
        }
        if (!down) return;
        const dx = e.clientX - down.lastX;
        if (Math.abs(e.clientX - down.x) > 6) down.moved = true;
        if (down.moved) {
          touched.current = true;
          scene.spinBy(dx * 0.012, (e.timeStamp - down.t) / 1000);
          go();
        }
        down.lastX = e.clientX;
        down.t = e.timeStamp;
      };
      const onDown = (e: PointerEvent) => {
        down = { x: e.clientX, y: e.clientY, lastX: e.clientX, t: e.timeStamp, moved: false };
      };
      const onUp = (e: PointerEvent) => {
        if (down && !down.moved && Math.abs(e.clientY - down.y) < 6) next();
        down = null;
      };
      const onCancel = () => {
        down = null;
      };
      host.addEventListener("pointermove", onMove);
      frame.addEventListener("pointerdown", onDown);
      frame.addEventListener("pointerup", onUp);
      window.addEventListener("pointercancel", onCancel);
      window.addEventListener("pointerup", onCancel);
      const onLost = (e: Event) => {
        e.preventDefault();
        dead = true;
        cancelAnimationFrame(raf);
        setOn(false);
        report.current({ step: 0, busy: false, live: false, next });
      };
      canvas.addEventListener("webglcontextlost", onLost);

      cleanup = () => {
        io.disconnect();
        ro.disconnect();
        document.removeEventListener("visibilitychange", onVisible);
        host.removeEventListener("pointermove", onMove);
        frame.removeEventListener("pointerdown", onDown);
        frame.removeEventListener("pointerup", onUp);
        window.removeEventListener("pointercancel", onCancel);
        window.removeEventListener("pointerup", onCancel);
        canvas.removeEventListener("webglcontextlost", onLost);
        scene.dispose();
        sceneRef.current = null;
      };

      fit();
      setOn(true);
      send();
      go();
    }

    // Биринчи навбатда матн, қидирув ва эълонлар; 3D — саҳифа бўшагач.
    let timer: ReturnType<typeof setTimeout> | undefined;
    const queue = () => {
      timer = setTimeout(() => void start().catch(() => {}), 250);
    };
    if (document.readyState === "complete") queue();
    else window.addEventListener("load", queue, { once: true });
    return () => {
      dead = true;
      clearTimeout(timer);
      window.removeEventListener("load", queue);
      cancelAnimationFrame(raf);
      cleanup();
    };
  }, [area, next]);

  return (
    <>
      <canvas ref={canvasRef} data-on={on} aria-hidden className="scene-canvas pointer-events-none absolute inset-0 h-full w-full" />
      <div ref={frameRef} className="relative w-full touch-pan-y select-none" style={{ aspectRatio: FRAME, cursor: on ? "grab" : undefined }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={still.src} alt={alt} width={still.width} height={still.height} fetchPriority="high" draggable={false} className={`absolute inset-0 h-full w-full transition-opacity duration-300 ${on ? "opacity-0" : ""}`} />
      </div>
    </>
  );
}
