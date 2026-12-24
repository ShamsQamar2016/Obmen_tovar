import { BRAND_CLIP } from "@obmen/shared";
import { Group, LatheGeometry, Mesh, PerspectiveCamera, PlaneGeometry, Scene, ShadowMaterial, Shape, Vector2, type Object3D, type Texture, type WebGLRenderer } from "three";
import { bicycle, car, guitar, headphones, house, laptop, paperclip, teapot } from "./goods";
import { gloss, paint, slab } from "./kit";
import { addLights, setupRenderer, studioEnvironment } from "./studio";

/*
 * Бош саҳифадаги саҳна: айланма супада иккита буюм туради — чапда «сизники», ўнгда «эвазига».
 * Алмаштирилганда супа ярим айланади, буюмлар жой алмашади, орқадаги бренд белгиси ҳам ярим айланади
 * (у ярим айланганда ўзига мос тушади). Кейин эски буюм кетади, навбатдагиси келади: скрепкадан уйгача.
 */

export const CHAIN = [
  { id: "clip", make: paperclip, size: 1, yaw: -0.35 },
  { id: "teapot", make: teapot, size: 0.98, yaw: -0.35 },
  { id: "headphones", make: headphones, size: 0.98, yaw: -0.5 },
  { id: "guitar", make: guitar, size: 1, yaw: -0.4 },
  { id: "bicycle", make: bicycle, size: 0.98, yaw: -0.5 },
  { id: "laptop", make: laptop, size: 0.98, yaw: -0.35 },
  { id: "car", make: car, size: 0.92, yaw: -0.62 },
  { id: "house", make: house, size: 0.92, yaw: -0.5 },
] as const;

const PAD = 1.42; // супа марказидан буюмгача
const TOP = 0.3; // супа баландлиги
const TURN = 1.15; // алмашув давомийлиги, сония
const SWAPOUT = 0.55;

/** Саҳна кадри шу тўртбурчакка мўлжалланган (эни / бўйи). Тайёр расм ҳам шу кадрда олинган. */
export const FRAME = 1.12;

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const pop = (t: number) => {
  const c = 1.4;
  return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2);
};
const clamp = (t: number) => Math.max(0, Math.min(1, t));

/** Бренд скрепкаси (вектор йўл) → 3D шакл. */
function brandShapes(): Shape[] {
  const out: Shape[] = [];
  let s = new Shape();
  let x = 0;
  let y = 0;
  const k = 1 / 20160;
  for (const [, cmd, args] of BRAND_CLIP.d.matchAll(/([Mclz])([^Mclz]*)/g)) {
    const n = (args.match(/-?[\d.]+/g) ?? []).map(Number);
    if (cmd === "M") {
      s = new Shape();
      [x, y] = n;
      s.moveTo(x * k - 0.5, y * k - 0.5);
      for (let i = 2; i < n.length; i += 2) {
        x += n[i];
        y += n[i + 1];
        s.lineTo(x * k - 0.5, y * k - 0.5);
      }
    } else if (cmd === "l") {
      for (let i = 0; i < n.length; i += 2) {
        x += n[i];
        y += n[i + 1];
        s.lineTo(x * k - 0.5, y * k - 0.5);
      }
    } else if (cmd === "c") {
      for (let i = 0; i < n.length; i += 6) {
        s.bezierCurveTo((x + n[i]) * k - 0.5, (y + n[i + 1]) * k - 0.5, (x + n[i + 2]) * k - 0.5, (y + n[i + 3]) * k - 0.5, (x + n[i + 4]) * k - 0.5, (y + n[i + 5]) * k - 0.5);
        x += n[i + 4];
        y += n[i + 5];
      }
    } else if (cmd === "z") {
      s.closePath();
      out.push(s);
    }
  }
  return out;
}

export function emblem(color = "#ffffff") {
  const g = new Group();
  const m = gloss(color, 0.3);
  for (const s of brandShapes()) g.add(slab(s, 0.075, 0.013, m, undefined, undefined, 10, 4));
  g.traverse((o) => {
    if (o instanceof Mesh) o.castShadow = o.receiveShadow = true;
  });
  return g;
}

function disc(profile: [number, number][], color: string, env: Texture, seg = 96) {
  // Супа юзаси ойнадек ялтирамайди: ранги тўйинган, буюмлар сояси аниқ тушсин.
  const mat = paint(color, 0.62);
  mat.envMap = env;
  mat.envMapIntensity = 0.32;
  const m = new Mesh(new LatheGeometry(profile.map(([x, y]) => new Vector2(x, y)), seg), mat);
  m.castShadow = m.receiveShadow = true;
  return m;
}
/** Юмалоқ қиррали диск кесими. */
const rim = (R: number, h: number, r: number, y = 0): [number, number][] => {
  const pts: [number, number][] = [[0, y], [R - r, y]];
  for (let i = 0; i <= 8; i++) {
    const a = -Math.PI / 2 + (Math.PI / 2) * (i / 8);
    pts.push([R - r + Math.cos(a) * r, y + r + Math.sin(a) * r]);
  }
  for (let i = 0; i <= 8; i++) {
    const a = (Math.PI / 2) * (i / 8);
    pts.push([R - r + Math.cos(a) * r, y + h - r + Math.sin(a) * r]);
  }
  pts.push([0, y + h]);
  return pts;
};

interface Slot {
  /** Занжирдаги ўрни. */
  i: number;
  holder: Group;
  spin: number;
  born: number;
  dying: number;
}

export interface StageState {
  step: number;
  busy: boolean;
}

export class SwapScene {
  scene = new Scene();
  camera = new PerspectiveCamera(26, FRAME, 0.5, 60);
  private table = new Group();
  private logo = new Group();
  private cache = new Map<number, Object3D>();
  private left: Slot;
  private right: Slot | null;
  private leaving: Slot[] = [];
  private turn = -1;
  private base = 0;
  private logoBase = 0;
  private time = 0;
  private env: Texture;
  /** Бармоқ билан айлантириш. */
  drag = 0;
  private dragV = 0;
  look = new Vector2();
  private lookNow = new Vector2();
  onChange?: (s: StageState) => void;

  constructor(
    private renderer: WebGLRenderer,
    public step = 0,
    shadow = 1024,
  ) {
    setupRenderer(renderer);
    this.env = studioEnvironment(renderer);
    this.scene.environment = this.env;
    this.scene.environmentIntensity = 0.8;
    addLights(this.scene, shadow, 3.6);

    this.table.add(disc(rim(2.62, TOP, 0.1), "#ffcf12", this.env));
    const pads = [-PAD, PAD].map((x) => {
      const p = disc(rim(1.06, 0.07, 0.035, TOP), "#ffffff", this.env);
      p.position.x = x;
      return p;
    });
    this.table.add(...pads);
    this.scene.add(this.table);

    const e = emblem("#3fd944");
    e.scale.setScalar(4.7);
    this.logo.add(e);
    this.logo.position.set(0, 2.12, -2.2);
    this.scene.add(this.logo);

    const floor = new Mesh(new PlaneGeometry(40, 40), new ShadowMaterial({ opacity: 0.34, color: "#012b06" }));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor);

    this.left = this.slot(step, -PAD);
    this.right = step + 1 < CHAIN.length ? this.slot(step + 1, PAD) : null;
    this.left.born = 1;
    if (this.right) this.right.born = 1;
    this.frame(0);
  }

  private good(i: number) {
    let o = this.cache.get(i);
    if (!o) {
      o = CHAIN[i].make();
      this.cache.set(i, o);
    }
    return o;
  }

  /** Кейинги буюмни олдиндан тайёрлаб қўяди (алмашув пайтида қотиб қолмасин). */
  warm() {
    const i = this.step + 2;
    if (i < CHAIN.length && !this.cache.has(i)) {
      const o = this.good(i);
      const s = new Scene();
      s.environment = this.env;
      s.add(o);
      this.renderer.compile(s, this.camera);
      s.remove(o);
      return true;
    }
    return false;
  }

  private slot(i: number, x: number): Slot {
    const holder = new Group();
    const o = this.good(i);
    o.scale.setScalar(CHAIN[i].size);
    holder.add(o);
    holder.position.set(x, TOP + 0.07, 0);
    this.table.add(holder);
    return { i, holder, spin: CHAIN[i].yaw, born: 0, dying: -1 };
  }

  get state(): StageState {
    return { step: this.step, busy: this.turn >= 0 };
  }

  swap() {
    if (this.turn >= 0 || !this.right) return false;
    this.turn = 0;
    this.onChange?.(this.state);
    return true;
  }

  restart() {
    if (this.turn >= 0) return;
    for (const s of [this.left, this.right]) if (s) this.leaving.push(Object.assign(s, { dying: 0 }));
    this.step = 0;
    const side = Math.cos(this.base) > 0 ? 1 : -1;
    this.left = this.slot(0, -PAD * side);
    this.right = this.slot(1, PAD * side);
    this.onChange?.(this.state);
  }

  /** Ҳаракат тугаб, фақат секин тебраниш қолганми. */
  get calm() {
    return this.turn < 0 && !this.leaving.length && this.left.born >= 1 && (!this.right || this.right.born >= 1);
  }

  update(dt: number) {
    this.time += dt;
    if (this.turn >= 0) {
      this.turn += dt / TURN;
      if (this.turn >= 1) {
        // Жой алмашди: олган буюм энди чапда — сизники.
        this.turn = -1;
        this.base += Math.PI;
        this.logoBase -= Math.PI;
        const old = this.left;
        old.dying = 0;
        this.leaving.push(old);
        this.left = this.right!;
        this.step += 1;
        const next = this.step + 1;
        const side = Math.cos(this.base) > 0 ? 1 : -1;
        this.right = next < CHAIN.length ? this.slot(next, PAD * side) : null;
        this.onChange?.(this.state);
      }
    }
    for (const s of [...this.leaving]) {
      s.dying += dt / 0.3;
      if (s.dying >= 1) {
        this.table.remove(s.holder);
        this.leaving.splice(this.leaving.indexOf(s), 1);
      }
    }
    for (const s of [this.left, this.right]) if (s && s.born < 1) s.born = Math.min(1, s.born + dt / SWAPOUT);
    this.dragV *= Math.exp(-dt * 3);
    this.drag += this.dragV * dt;
    this.lookNow.lerp(this.look, 1 - Math.exp(-dt * 4));
    this.frame(dt);
  }

  spinBy(dx: number, dt: number) {
    this.drag += dx;
    this.dragV = dt > 0 ? Math.max(-9, Math.min(9, dx / dt)) : 0;
  }

  private frame(_dt: number) {
    const e = this.turn >= 0 ? ease(clamp(this.turn)) : 0;
    const a = this.base + e * Math.PI;
    this.table.rotation.y = a;
    this.logo.rotation.z = this.logoBase - e * Math.PI;
    const hop = this.turn >= 0 ? Math.sin(Math.PI * clamp(this.turn)) : 0;
    this.logo.position.z = -2.2 - hop * 0.3;
    const sway = Math.sin(this.time * 0.7) * 0.16;
    for (const s of [this.left, this.right, ...this.leaving]) {
      if (!s) continue;
      // Супа айланса ҳам буюм ўз олди билан қараб туради; алмашув пайтида бир марта тўлиқ айланади.
      s.holder.rotation.y = s.spin - a + sway + this.drag + e * Math.PI * 2;
      const grow = s.dying >= 0 ? 1 - clamp(s.dying) : pop(clamp(s.born));
      s.holder.scale.setScalar(Math.max(grow, 0.001));
      s.holder.position.y = TOP + 0.07 + hop * 0.42 + (1 - clamp(s.born)) * 0.9;
    }
    const cx = this.lookNow.x * 0.55;
    const cy = 4.9 + this.lookNow.y * 0.3;
    this.camera.position.set(cx, cy, 11.6);
    this.camera.lookAt(0, 1.5, 0);
  }

  /**
   * Кадрни саҳифага жойлаш: `frame` — саҳна чизиладиган тўртбурчак, `canvas` — уни ўраб турган каттароқ юза
   * (буюмларнинг сояси ва ҳаракати кадр четида кесилиб қолмасин).
   */
  fit(canvasW: number, canvasH: number, fx: number, fy: number, fw: number, fh: number) {
    this.camera.aspect = fw / fh;
    this.camera.setViewOffset(fw, fh, -fx, -fy, canvasW, canvasH);
    this.camera.updateProjectionMatrix();
  }

  render() {
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    this.scene.traverse((o) => {
      if (o instanceof Mesh) o.geometry.dispose();
    });
    this.env.dispose();
    this.renderer.dispose();
  }
}
