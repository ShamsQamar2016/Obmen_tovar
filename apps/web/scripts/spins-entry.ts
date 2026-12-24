import { WebGLRenderer, type Object3D } from "three";
import { CHAIN, SwapScene } from "../src/scene/stage";

/* scripts/render-spins.mjs учун: тинч турганда ҳар буюмнинг ўз ўқида айланиш кадрлари (илова учун). */

interface Slot {
  holder: Object3D;
  spin: number;
}
type Inner = { time: number; left: Slot; right: Slot | null; table: Object3D; logo: Object3D };

/** Битта жойдаги буюм: step — алмашув босқичи, side — чап (сизники) ёки ўнг (эвазига). */
export function drawSpin(
  canvas: HTMLCanvasElement,
  w: number,
  h: number,
  step: number,
  side: "left" | "right",
  frames: number,
  each: (kind: "empty" | "full" | "mask", px: Uint8Array, i: number) => void,
) {
  const r = new WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.setSize(w, h, false);
  const s = new SwapScene(r, step, 2048);
  const inner = s as unknown as Inner;
  s.fit(w, h, 0, 0, w, h);
  const gl = r.getContext();
  const shot = (kind: "empty" | "full" | "mask", i: number) => {
    inner.time = 0;
    s.update(0);
    s.render();
    const px = new Uint8Array(w * h * 4);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
    each(kind, px, i);
  };
  const me = inner[side]!;
  const other = side === "left" ? inner.right : inner.left;
  if (other) other.holder.visible = false;
  // Ўнгдаги буюм чапда ҳам кўрсатилади, у ерда супа чети бошқа томонда: соя четда синмасин, супа кенгроқ чизилади.
  if (side === "right") inner.table.children[0].scale.set(3, 1, 3);
  me.holder.visible = false;
  shot("empty", 0);
  me.holder.visible = true;
  const yaw = me.spin;
  // Фақат буюмнинг ўзи (сояси ва супасиз): четини аниқ кесиш учун.
  const rest = [...s.scene.children, ...inner.table.children].filter((o) => o !== inner.table && o !== me.holder && !(o as unknown as { isLight?: boolean }).isLight);
  for (let i = 0; i < frames; i++) {
    me.spin = yaw + (i / frames) * Math.PI * 2;
    shot("full", i);
    const was = rest.map((o) => o.visible);
    rest.forEach((o) => (o.visible = false));
    shot("mask", i);
    rest.forEach((o, k) => (o.visible = was[k]));
  }
}

export const STEPS = CHAIN.length - 1;
