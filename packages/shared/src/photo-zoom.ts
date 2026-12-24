/**
 * Расмни бутун экранда катталаштириш ва суриш: фақат ҳисоб-китоб, экранга боғлиқ эмас.
 * Координаталар саҳна (расм турган қора майдон) марказидан ҳисобланади. Расм `translate(x, y) scale(s)` билан чизилади,
 * шунинг учун бармоқ қаёққа юрса, расм ҳам ўша томонга шунча юради (аввал transform-origin сурилиб, расм тескари юрарди).
 */
export interface ZoomView {
  s: number;
  x: number;
  y: number;
}
/** Саҳна (w, h) ва расмнинг ўз ўлчами (iw, ih; юкланмаган бўлса 0). */
export interface ZoomBox {
  w: number;
  h: number;
  iw: number;
  ih: number;
}
export type ZoomAction = "next" | "prev" | null;

export const ZOOM_MAX = 5;
export const ZOOM_TAP = 2.5;
const NORMAL: ZoomView = { s: 1, x: 0, y: 0 };
const ZOOMED = 1.02;

const between = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v)) + 0; // + 0: -0 чиқмасин

/** Расм четидан нарига сурилмасин: четида тўхтайди, саҳнадан кичик томони марказда туради. */
export function clampZoom(v: ZoomView, box: ZoomBox): ZoomView {
  const fit = box.iw && box.ih ? Math.min(box.w / box.iw, box.h / box.ih) : 0;
  const w = fit ? box.iw * fit : box.w;
  const h = fit ? box.ih * fit : box.h;
  const mx = Math.max(0, (w * v.s - box.w) / 2);
  const my = Math.max(0, (h * v.s - box.h) / 2);
  return { s: v.s, x: between(v.x, -mx, mx), y: between(v.y, -my, my) };
}

/** (px, py) нуқта ўз жойида қолган ҳолда ўлчамни ўзгартириш. */
export function zoomAt(v: ZoomView, s: number, px: number, py: number): ZoomView {
  const k = s / v.s;
  return { s, x: px - (px - v.x) * k, y: py - (py - v.y) * k };
}

interface Finger {
  x: number;
  y: number;
}

/** Бармоқ (ёки сичқонча) ҳаракатларини расм ҳолатига айлантиради. */
export class PhotoGesture {
  view: ZoomView = NORMAL;
  private fingers = new Map<number, Finger>();
  private start = { x: 0, y: 0, t: 0 };
  private moved = false;
  private pinched = false;
  private lastTap: { x: number; y: number; t: number } | null = null;

  constructor(private box: () => ZoomBox) {}

  get zoomed() {
    return this.view.s > ZOOMED;
  }
  get active() {
    return this.fingers.size > 0;
  }

  reset() {
    this.view = NORMAL;
    this.lastTap = null;
  }

  down(id: number, x: number, y: number, t: number) {
    if (!this.fingers.size) {
      this.start = { x, y, t };
      this.moved = this.pinched = false;
    }
    this.fingers.set(id, { x, y });
    if (this.fingers.size > 1) this.pinched = true;
  }

  move(id: number, x: number, y: number) {
    const f = this.fingers.get(id);
    if (!f) return;
    const other = [...this.fingers].find(([k]) => k !== id)?.[1];
    if (Math.hypot(x - this.start.x, y - this.start.y) > 8) this.moved = true;
    if (other) {
      // Икки бармоқ: оралиғи ўлчамни, ўртаси жойни белгилайди.
      const before = Math.hypot(f.x - other.x, f.y - other.y) || 1;
      const after = Math.hypot(x - other.x, y - other.y) || 1;
      const s = between((this.view.s * after) / before, 0.8, ZOOM_MAX);
      const mx = (f.x + other.x) / 2;
      const my = (f.y + other.y) / 2;
      const v = zoomAt(this.view, s, mx, my);
      this.view = clampZoom({ s, x: v.x + (x - f.x) / 2, y: v.y + (y - f.y) / 2 }, this.box());
    } else if (this.zoomed) {
      this.view = clampZoom({ s: this.view.s, x: this.view.x + x - f.x, y: this.view.y + y - f.y }, this.box());
    } else if (!this.pinched && this.moved) {
      // Оддий ўлчамда расм ёнга, бармоқ кетидан сурилади (варақлаш).
      this.view = { s: 1, x: x - this.start.x, y: 0 };
    }
    this.fingers.set(id, { x, y });
  }

  /** Бармоқ кўтарилди. `single`: сичқонча бир босишда катталаштиради, бармоқ эса икки марта босганда. */
  up(id: number, x: number, y: number, t: number, single = false): ZoomAction {
    if (!this.fingers.delete(id) || this.fingers.size) return null;
    if (this.pinched) {
      this.lastTap = null;
      if (this.view.s < 1.08) this.view = NORMAL;
      return null;
    }
    const dx = x - this.start.x;
    const dy = y - this.start.y;
    if (this.moved) {
      this.lastTap = null;
      if (this.zoomed) return null;
      this.view = NORMAL;
      return Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5 ? (dx < 0 ? "next" : "prev") : null;
    }
    if (t - this.start.t > 400) return null;
    const twice = this.lastTap && t - this.lastTap.t < 320 && Math.hypot(x - this.lastTap.x, y - this.lastTap.y) < 40;
    if (single || twice) {
      this.lastTap = null;
      this.view = this.zoomed ? NORMAL : clampZoom(zoomAt(NORMAL, ZOOM_TAP, x, y), this.box());
    } else this.lastTap = { x, y, t };
    return null;
  }

  /** Тизим ҳаракатни тўхтатди (масалан, қўнғироқ келди): варақламаймиз. */
  cancel(id: number) {
    if (this.fingers.delete(id) && !this.fingers.size && !this.zoomed) this.view = NORMAL;
  }

  /** Сичқонча ғилдираги. */
  wheel(delta: number, x: number, y: number) {
    const s = between(this.view.s * Math.exp(-delta * 0.002), 1, ZOOM_MAX);
    this.view = s < ZOOMED ? NORMAL : clampZoom(zoomAt(this.view, s, x, y), this.box());
  }
}
