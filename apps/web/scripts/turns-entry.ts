import { WebGLRenderer } from "three";
import { CHAIN, SwapScene } from "../src/scene/stage";

/* scripts/render-turns.mjs учун: ҳар алмашувнинг ҳаракат кадрлари (илова учун). */

const TURN = 1.15; // scene/stage.ts → TURN
/** Айланиш улуши (0…1): кадрлар тезлик юқори жойда зичроқ олинади, шунда ҳаракат сакрамайди. */
const ANGLES = [0.006, 0.025, 0.06, 0.11, 0.165, 0.225, 0.285, 0.345, 0.405, 0.465, 0.525, 0.585, 0.645, 0.705, 0.765, 0.825, 0.88, 0.93, 0.97, 0.992, 1];
const inverse = (e: number) => (e < 0.5 ? Math.cbrt(e / 4) : 1 - Math.cbrt((1 - e) * 2) / 2);

/** Ҳар кадрнинг вақти, сония: аввал айланиш, кейин навбатдаги буюмнинг тушиши (охиргисида — уйнинг ўртага чиқиши). */
export function times(step: number, frames: number): number[] {
  const rest = frames - ANGLES.length;
  const tail = step === CHAIN.length - 2 ? 0.92 : 0.57;
  return [...ANGLES.map((e) => inverse(e) * TURN), ...Array.from({ length: rest }, (_, i) => TURN + (tail * (i + 1)) / rest)];
}

/** Битта алмашув: супа айланади, эски буюм кетиб, навбатдагиси тушади. */
export function drawTurn(canvas: HTMLCanvasElement, w: number, h: number, step: number, frames: number, each: (px: Uint8Array, i: number) => void) {
  const r = new WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.setSize(w, h, false);
  const s = new SwapScene(r, step, 2048);
  const inner = s as unknown as { time: number; celebrate: () => void };
  // Рангли қоғозларни илованинг ўзи сочади.
  inner.celebrate = () => {};
  s.fit(w, h, 0, 0, w, h);
  s.swap();
  const gl = r.getContext();
  const at = times(step, frames);
  for (let i = 0; i < frames; i++) {
    // Секин тебранишсиз: охирги кадр кейинги тайёр расмга айнан мос тушсин.
    inner.time = 0;
    s.update(at[i] - (at[i - 1] ?? 0) + (i === ANGLES.length - 1 ? 1e-4 : 0));
    inner.time = 0;
    s.update(0);
    s.render();
    const px = new Uint8Array(w * h * 4);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
    each(px, i);
  }
}

export const STEPS = CHAIN.length - 1;
