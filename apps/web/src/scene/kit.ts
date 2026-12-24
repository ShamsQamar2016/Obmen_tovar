import {
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  CylinderGeometry,
  DataTexture,
  ExtrudeGeometry,
  Group,
  LatheGeometry,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Object3D,
  RepeatWrapping,
  Shape,
  SphereGeometry,
  SRGBColorSpace,
  TorusGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
  Box3,
  type Curve,
  type Material,
} from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/*
 * 3D буюмларни ясаш учун кичик асбоблар. Расм ёки тайёр модель файли юкланмайди: ҳамма буюм коддан ясалади,
 * шунинг учун саҳна енгил ва ҳеч кимнинг дизайни кўчирилмаган.
 */

export type Vec = [number, number, number];

/** Оддий бўялган юза. */
export const paint = (color: string, roughness = 0.45, metalness = 0) => new MeshStandardMaterial({ color, roughness, metalness });
/** Лакланган, ялтироқ юза (велосипед рамаси, машина, скрепка). */
export const gloss = (color: string, roughness = 0.28) => new MeshPhysicalMaterial({ color, roughness, clearcoat: 1, clearcoatRoughness: 0.08 });
export const chrome = (color = "#dfe5ea", roughness = 0.18) => new MeshStandardMaterial({ color, roughness, metalness: 1 });

export const v3 = (p: Vec) => new Vector3(p[0], p[1], p[2]);

function place(geo: BufferGeometry, mat: Material, pos: Vec = [0, 0, 0], rot: Vec = [0, 0, 0]) {
  const m = new Mesh(geo, mat);
  m.position.set(...pos);
  m.rotation.set(...rot);
  return m;
}

export const box = (w: number, h: number, d: number, r: number, mat: Material, pos?: Vec, rot?: Vec, seg = 3) =>
  place(new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4)), mat, pos, rot);

/** Цилиндр: ўқи y бўйлаб; rot билан буралади. */
export const cyl = (rt: number, rb: number, h: number, mat: Material, pos?: Vec, rot?: Vec, seg = 40) =>
  place(new CylinderGeometry(rt, rb, h, seg), mat, pos, rot);

export const ball = (r: number, mat: Material, pos?: Vec, scale: Vec = [1, 1, 1], seg = 32) => {
  const m = place(new SphereGeometry(r, seg, Math.round(seg * 0.7)), mat, pos);
  m.scale.set(...scale);
  return m;
};

export const ring = (R: number, r: number, mat: Material, pos?: Vec, rot?: Vec, arc = Math.PI * 2, seg = 56) =>
  place(new TorusGeometry(R, r, 14, seg, arc), mat, pos, rot);

/** Икки нуқта орасидаги най (рама, спица, тор). */
export function rod(a: Vec, b: Vec, r: number, mat: Material, r2 = r, seg = 14) {
  const A = v3(a);
  const B = v3(b);
  const m = new Mesh(new CylinderGeometry(r2, r, A.distanceTo(B), seg), mat);
  m.position.copy(A).add(B).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), B.sub(A).normalize());
  return m;
}

/** Нуқталардан ўтувчи силлиқ эгри най. */
export const pipe = (pts: Vec[], r: number, mat: Material, seg = 48, radial = 12) =>
  place(new TubeGeometry(new CatmullRomCurve3(pts.map(v3), false, "catmullrom", 0.5), seg, r, radial), mat);

export const pipeAlong = (curve: Curve<Vector3>, r: number, mat: Material, seg = 200, radial = 16) => place(new TubeGeometry(curve, seg, r, radial), mat);

/** Йўғонлиги ўзгарадиган най (чойнак жўмраги). */
export function taper(pts: Vec[], radii: number[], mat: Material, seg = 40, radial = 20) {
  const curve = new CatmullRomCurve3(pts.map(v3));
  const geo = new TubeGeometry(curve, seg, 1, radial);
  const p = geo.attributes.position as BufferAttribute;
  const c = new Vector3();
  const q = new Vector3();
  for (let i = 0; i <= seg; i++) {
    const t = i / seg;
    const f = t * (radii.length - 1);
    const k = Math.min(Math.floor(f), radii.length - 2);
    const r = radii[k] + (radii[k + 1] - radii[k]) * (f - k);
    curve.getPointAt(t, c);
    for (let j = 0; j <= radial; j++) {
      const n = i * (radial + 1) + j;
      q.fromBufferAttribute(p, n).sub(c).multiplyScalar(r).add(c);
      p.setXYZ(n, q.x, q.y, q.z);
    }
  }
  geo.computeVertexNormals();
  return place(geo, mat);
}

/** Айланма шакл (чойнак, пиёла). smooth: нуқталар орасини силлиқлайди. */
export function turned(profile: [number, number][], mat: Material, smooth = true, seg = 64) {
  const pts = smooth
    ? new CatmullRomCurve3(profile.map(([x, y]) => new Vector3(x, y, 0)), false, "centripetal").getPoints(60).map((p) => new Vector2(Math.max(p.x, 0), p.y))
    : profile.map(([x, y]) => new Vector2(x, y));
  return place(new LatheGeometry(pts, seg), mat);
}

/** Ясси шаклга қалинлик бериш (гитара корпуси, машина ёни). Марказ — z = 0. */
export function slab(shape: Shape, depth: number, bevel: number, mat: Material, pos?: Vec, rot?: Vec, curveSegments = 28, bevelSegments = 5) {
  const geo = new ExtrudeGeometry(shape, { depth: Math.max(depth - bevel * 2, 0.001), bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments, curveSegments });
  geo.translate(0, 0, -Math.max(depth - bevel * 2, 0.001) / 2);
  return place(geo, mat, pos, rot);
}

/** Силлиқ ёпиқ контур: [x, y] нуқталардан. */
export function outline(pts: [number, number][], closed = true) {
  const c = new CatmullRomCurve3(pts.map(([x, y]) => new Vector3(x, y, 0)), closed, "catmullrom", 0.5).getPoints(pts.length * 10);
  return new Shape(c.map((p) => new Vector2(p.x, p.y)));
}

/** Бурчаклари юмалоқланган кўпбурчак: [x, y, радиус]. */
export function rounded(pts: [number, number, number][]) {
  const s = new Shape();
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const [px, py] = pts[(i + n - 1) % n];
    const [x, y, r] = pts[i];
    const [nx, ny] = pts[(i + 1) % n];
    const a = new Vector2(px - x, py - y);
    const b = new Vector2(nx - x, ny - y);
    const ra = Math.min(r, a.length() / 2);
    const rb = Math.min(r, b.length() / 2);
    a.setLength(ra);
    b.setLength(rb);
    if (i === 0) s.moveTo(x + a.x, y + a.y);
    else s.lineTo(x + a.x, y + a.y);
    s.quadraticCurveTo(x, y, x + b.x, y + b.y);
  }
  s.closePath();
  return s;
}

type RGB = [number, number, number];
export const rgb = (hex: string): RGB => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
export const mix = (a: RGB, b: RGB, t: number): RGB => {
  const k = Math.max(0, Math.min(1, t));
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
};

/** Нақш ёки экран расми: ҳар нуқтанинг ранги функция билан ҳисобланади (u, v — 0..1). */
export function pattern(w: number, h: number, fn: (u: number, v: number) => RGB) {
  const data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const c = fn((x + 0.5) / w, (y + 0.5) / h);
      const i = (y * w + x) * 4;
      data[i] = c[0];
      data[i + 1] = c[1];
      data[i + 2] = c[2];
      data[i + 3] = 255;
    }
  }
  const t = new DataTexture(data, w, h);
  t.colorSpace = SRGBColorSpace;
  t.wrapS = t.wrapT = RepeatWrapping;
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

/** Текстурани шаклнинг x/y ўлчамига мослайди (slab учун). */
export function fitTexture(t: DataTexture, x0: number, y0: number, w: number, h: number) {
  t.repeat.set(1 / w, 1 / h);
  t.offset.set(-x0 / w, -y0 / h);
  return t;
}

/**
 * Юзлаб майда қисмларни ҳар ранг учун биттадан шаклга бирлаштиради: телефон видеочипига жуда енгиллашади.
 * Буюм энг катта томони `size` бўладиган қилиб кичрайтирилади, таги y = 0 да, маркази x = z = 0 да.
 */
export function bake(parts: Object3D[], size = 2, by: "max" | "height" = "max"): Group {
  const src = new Group();
  src.add(...parts);
  src.updateMatrixWorld(true);
  const byMat = new Map<Material, BufferGeometry[]>();
  src.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    const mat = o.material as Material;
    let g = (o.geometry as BufferGeometry).clone();
    if (g.index) g = g.toNonIndexed();
    g.applyMatrix4(o.matrixWorld);
    for (const name of Object.keys(g.attributes)) if (!["position", "normal", "uv"].includes(name)) g.deleteAttribute(name);
    g.clearGroups();
    const list = byMat.get(mat) ?? [];
    list.push(g);
    byMat.set(mat, list);
  });
  const out = new Group();
  const inner = new Group();
  for (const [mat, list] of byMat) {
    const m = new Mesh(mergeGeometries(list, false), mat);
    m.castShadow = true;
    m.receiveShadow = true;
    inner.add(m);
  }
  const b = new Box3().setFromObject(inner);
  const s = b.getSize(new Vector3());
  const c = b.getCenter(new Vector3());
  const k = size / (by === "height" ? s.y : Math.max(s.x, s.y, s.z));
  inner.scale.setScalar(k);
  inner.position.set(-c.x * k, -b.min.y * k, -c.z * k);
  out.add(inner);
  return out;
}
