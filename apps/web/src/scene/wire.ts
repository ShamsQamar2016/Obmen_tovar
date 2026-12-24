import { CatmullRomCurve3, Vector3 } from "three";

/*
 * Битта пўлат сим: олдидан қаралса — скрепка, ёнидан қаралса — уй.
 * Симнинг ҳар нуқтасида баландлик (y) умумий: x скрепка чизиғидан, z уй чизиғидан олинади.
 */

/** Уй ёни: девор баландлиги ва ярим эни. */
const WALL = 0.56;
const HALF = 0.47;
/** Берилган баландликда уйнинг девори ёки томи марказдан қанча узоқда. */
const side = (y: number) => -(y <= WALL ? HALF : HALF * (1 - (y - WALL) / (1 - WALL)));

type P = [number, number, number];

export function wirePoints(): Vector3[] {
  const out: P[] = [];
  const A = 0.098; // ички ҳалқа ярим эни
  const B = 0.18; // ташқи ҳалқа ярим эни
  const N = 26;
  const leg = (x: number, y0: number, y1: number, s: number) => {
    for (let i = 0; i <= N; i++) {
      const y = y0 + ((y1 - y0) * i) / N;
      out.push([x, y, s * side(y)]);
    }
  };
  /** Ярим айлана: cx маркази, r радиус, cy баландлик; dir = +1 тепада, -1 пастда. */
  const bend = (cx: number, r: number, cy: number, dir: number, from: number, to: number, s: number) => {
    for (let i = 1; i < 18; i++) {
      const a = from + ((to - from) * i) / 18;
      const y = cy + dir * Math.sin(a) * r;
      out.push([cx + Math.cos(a) * r, y, s * side(y)]);
    }
  };
  const top1 = 0.8;
  leg(A, 0.27, top1 - A, -1);
  bend(0, A, top1 - A, 1, 0, Math.PI, -1);
  const rb = (A + B) / 2;
  const cb = (B - A) / 2;
  leg(-A, top1 - A, rb, -1);
  // Пастки ҳалқа: ярмида пол бўйлаб (z) нариги деворга ўтади.
  bend(cb, rb, rb, -1, Math.PI, Math.PI / 2, -1);
  for (let i = 0; i <= 20; i++) out.push([cb, 0, HALF - (2 * HALF * i) / 20]);
  bend(cb, rb, rb, -1, Math.PI / 2, 0, 1);
  leg(B, rb, 1 - B, 1);
  bend(0, B, 1 - B, 1, 0, Math.PI / 2, 1);
  out.push([0, 1, 0]);
  bend(0, B, 1 - B, 1, Math.PI / 2, Math.PI, -1);
  leg(-B, 1 - B, 0.3, -1);

  // Нуқталарни бир текис қадамга келтириб, бурчакларни ҳақиқий сим эгилгандек силлиқлаймиз.
  const dense: Vector3[] = [];
  const step = 0.008;
  let prev = new Vector3(...out[0]);
  dense.push(prev.clone());
  for (let i = 1; i < out.length; i++) {
    const p = new Vector3(...out[i]);
    const d = p.distanceTo(prev);
    if (d < 1e-5) continue;
    const n = Math.max(1, Math.round(d / step));
    for (let k = 1; k <= n; k++) dense.push(prev.clone().lerp(p, k / n));
    prev = p;
  }
  let cur = dense;
  for (let pass = 0; pass < 10; pass++) {
    cur = cur.map((p, i) => (i === 0 || i === cur.length - 1 ? p : p.clone().multiplyScalar(2).add(cur[i - 1]).add(cur[i + 1]).multiplyScalar(0.25)));
  }
  return cur.filter((_, i) => i % 3 === 0 || i === cur.length - 1);
}

export const wireCurve = () => new CatmullRomCurve3(wirePoints(), false, "centripetal");
