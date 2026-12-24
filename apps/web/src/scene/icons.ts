import { MeshPhysicalMaterial, MeshStandardMaterial, Shape, Vector2, type Group, type Object3D } from "three";
import { bake, ball, box, chrome, cyl, fitTexture, gloss, mix, outline, paint, pattern, pipe, rgb, ring, rod, rounded, slab, turned, type Vec } from "./kit";

/*
 * Тоифа ва эълон турлари белгилари учун 3D буюмлар. Браузерга юкланмайди: scripts/render-art.mjs шулардан
 * тайёр расмлар (public/art) чизади.
 */

export function phone(): Group {
  const shell = gloss("#6d3df5", 0.25);
  const steel = chrome("#cfd3e6");
  const dark = paint("#0e0f14", 0.3);
  const wall = pattern(300, 600, (u, v) => {
    const a = Math.hypot(u - 0.2, (v - 0.85) * 1.9);
    const b = Math.hypot(u - 0.9, (v - 0.3) * 1.9);
    let c = mix(rgb("#ff3d77"), rgb("#ffb629"), a * 0.9);
    c = mix(rgb("#38d0ff"), c, b * 1.35);
    // Илова белгилари
    const gx = (u - 0.1) / 0.2;
    const gy = (v - 0.07) / 0.1;
    const inRow = (r: number) => gy >= r && gy < r + 1 && gx >= 0 && gx < 4;
    if (inRow(0) || inRow(2) || inRow(3.1)) {
      const x = (gx % 1) - 0.5;
      const y = ((gy - (inRow(0) ? 0 : inRow(2) ? 2 : 3.1)) % 1) - 0.5;
      if (Math.max(Math.abs(x), Math.abs(y)) < 0.33 && Math.hypot(Math.max(Math.abs(x) - 0.2, 0), Math.max(Math.abs(y) - 0.2, 0)) < 0.13) return [rgb("#ffffff"), rgb("#22c55e"), rgb("#ffd21a"), rgb("#1e6bff")][(Math.floor(gx) + Math.floor(gy)) % 4];
    }
    return c;
  });
  fitTexture(wall, -0.52, -1.1, 1.04, 2.2);
  const screen = new MeshStandardMaterial({ color: "#000", emissive: "#fff", emissiveMap: wall, emissiveIntensity: 0.9, roughness: 0.15 });
  const body = rounded([[-0.58, -1.16, 0.2], [0.58, -1.16, 0.2], [0.58, 1.16, 0.2], [-0.58, 1.16, 0.2]]);
  const glass = rounded([[-0.55, -1.13, 0.17], [0.55, -1.13, 0.17], [0.55, 1.13, 0.17], [-0.55, 1.13, 0.17]]);
  const view = rounded([[-0.51, -1.09, 0.14], [0.51, -1.09, 0.14], [0.51, 1.09, 0.14], [-0.51, 1.09, 0.14]]);
  const g = bake([slab(body, 0.17, 0.04, shell), slab(body, 0.1, 0.01, steel), slab(glass, 0.02, 0.006, dark, [0, 0, 0.083]), slab(view, 0.008, 0, screen, [0, 0, 0.096]), box(0.24, 0.07, 0.012, 0.03, dark, [0, 0.98, 0.1])], 2.3);
  g.rotation.x = -0.12;
  return bake([g], 2.2);
}

export function tshirt(): Group {
  const cloth = paint("#ff2f4e", 0.78);
  const trim = paint("#ffffff", 0.7);
  const s = outline([[-0.3, 0.92], [-0.62, 0.8], [-0.9, 0.55], [-1.14, 0.18], [-1.02, 0.06], [-0.82, -0.02], [-0.72, 0.1], [-0.62, 0.22], [-0.6, -0.3], [-0.62, -0.95], [-0.4, -1.02], [0, -1.04], [0.4, -1.02], [0.62, -0.95], [0.6, -0.3], [0.62, 0.22], [0.72, 0.1], [0.82, -0.02], [1.02, 0.06], [1.14, 0.18], [0.9, 0.55], [0.62, 0.8], [0.3, 0.92], [0.18, 0.76], [0, 0.7], [-0.18, 0.76]]);
  const neck = Array.from({ length: 11 }, (_, i): Vec => {
    const a = Math.PI + (Math.PI * i) / 10;
    return [Math.cos(a) * 0.31, 0.93 + Math.sin(a) * 0.235, 0.13];
  });
  const star = new Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 0.13 : 0.29;
    const a = Math.PI / 2 + (i * Math.PI) / 5;
    if (i) star.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    else star.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  return bake([slab(s, 0.42, 0.18, cloth, undefined, undefined, 12, 10), pipe(neck, 0.035, trim), slab(star, 0.06, 0.02, paint("#ffcf12", 0.6), [0, 0.08, 0.215]), rod([-1.09, 0.2, 0.08], [-0.86, 0.03, 0.08], 0.03, trim), rod([1.09, 0.2, 0.08], [0.86, 0.03, 0.08], 0.03, trim)], 2.1);
}

export function sofa(): Group {
  const fab = paint("#0f9d7a", 0.85);
  const light = paint("#17b78f", 0.85);
  const pillow = paint("#ffcf12", 0.8);
  const pillow2 = paint("#ff5a36", 0.8);
  const wood = paint("#8a4a1e", 0.5);
  const parts: Object3D[] = [
    box(2.5, 0.34, 1.1, 0.12, fab, [0, 0.42, 0], undefined, 6),
    box(2.44, 0.95, 0.34, 0.16, fab, [0, 0.92, -0.42], [-0.12, 0, 0], 6),
    ...[-1, 1].map((s) => box(0.34, 0.72, 1.14, 0.16, fab, [s * 1.18, 0.6, 0.02], undefined, 6)),
    ...[-1, 1].map((s) => box(1.0, 0.26, 0.92, 0.11, light, [s * 0.505, 0.67, 0.1], undefined, 6)),
    ...[-1, 1].map((s) => box(1.0, 0.62, 0.26, 0.12, light, [s * 0.505, 1.05, -0.24], [-0.16, 0, 0], 6)),
    box(0.52, 0.52, 0.2, 0.1, pillow, [-0.7, 1.0, 0.02], [-0.3, 0.25, 0.12], 6),
    box(0.46, 0.46, 0.18, 0.09, pillow2, [0.74, 0.97, 0.04], [-0.32, -0.25, -0.1], 6),
  ];
  for (const x of [-1.1, 1.1]) for (const z of [-0.4, 0.42]) parts.push(cyl(0.05, 0.035, 0.26, wood, [x, 0.13, z]));
  return bake(parts, 2.6);
}

export function football(): Group {
  const map = pattern(1024, 512, (u, v) => {
    // Икосаэдр учлари — қора бешбурчаклар; қирралар бўйлаб чоклар.
    const th = u * Math.PI * 2;
    const ph = v * Math.PI;
    const p = new Vec3(Math.sin(ph) * Math.cos(th), Math.cos(ph), Math.sin(ph) * Math.sin(th));
    const d = VERTS.map((q) => p.dot(q)).sort((a, b) => b - a);
    if (d[0] > 0.935 + (d[1] - 0.45) * 0.02) return rgb("#15171c");
    if (d[0] - d[1] < 0.012 && d[0] < 0.94) return rgb("#b9bec8");
    return rgb("#ffffff");
  });
  return bake([ball(1, new MeshPhysicalMaterial({ map, roughness: 0.35, clearcoat: 0.6 }), [0, 1, 0], undefined, 72)], 2);
}
class Vec3 {
  constructor(
    public x: number,
    public y: number,
    public z: number,
  ) {}
  dot(o: Vec3) {
    return this.x * o.x + this.y * o.y + this.z * o.z;
  }
}
const PHI = (1 + Math.sqrt(5)) / 2;
const VERTS = [-1, 1].flatMap((a) => [-PHI, PHI].flatMap((b) => [[0, a, b], [a, b, 0], [b, 0, a]])).map(([x, y, z]) => {
  const n = Math.hypot(x, y, z);
  return new Vec3(x / n, y / n, z / n);
});

export function books(): Group {
  const page = paint("#fff7e2", 0.9);
  const gold = chrome("#f2c14a", 0.35);
  const book = (w: number, h: number, d: number, color: string, y: number, ry: number) => {
    const c = gloss(color, 0.45);
    const g = bake([box(w, 0.045, d, 0.02, c, [0, 0.022, 0]), box(w, 0.045, d, 0.02, c, [0, h - 0.022, 0]), box(w - 0.09, h - 0.07, d - 0.1, 0.01, page, [0.01, h / 2, 0]), box(0.06, h, d, 0.028, c, [-w / 2 + 0.02, h / 2, 0]), ...[-0.36, 0.36].map((z) => box(0.066, h + 0.004, 0.035, 0.01, gold, [-w / 2 + 0.018, h / 2, z * d]))], Math.max(w, d));
    g.position.y = y;
    g.rotation.y = ry;
    return g;
  };
  const top = book(1.3, 0.24, 0.95, "#1e6bff", 0.62, 1.9);
  return bake([book(1.62, 0.34, 1.16, "#0b9a3c", 0, 1.62), book(1.5, 0.28, 1.08, "#ff3b2f", 0.34, 1.42), top, book(1.12, 0.2, 0.84, "#ffb600", 0.86, 1.6)], 2);
}

export function tools(): Group {
  const steel = chrome("#c9d1da", 0.28);
  const wood = gloss("#c9732b", 0.45);
  const red = gloss("#ff3b2f", 0.35);
  const dark = paint("#1b1d22", 0.7);
  // Болға
  const hammer = bake([
    rod([0, 0, 0], [0, 1.9, 0], 0.085, wood, 0.065),
    rod([0, 0, 0], [0, 0.75, 0], 0.098, dark, 0.09),
    box(0.2, 0.26, 0.2, 0.04, steel, [0, 1.9, 0]),
    cyl(0.13, 0.13, 0.18, steel, [-0.36, 1.92, 0], [0, 0, Math.PI / 2]),
    rod([-0.1, 1.92, 0], [-0.3, 1.92, 0], 0.085, steel),
    ...[-0.055, 0.055].map((z) => slab(outline([[0, 0.12], [0.22, 0.1], [0.46, -0.06], [0.58, -0.26], [0.48, -0.16], [0.26, -0.08], [0, -0.1]]), 0.07, 0.015, steel, [0.06, 1.92, z])),
  ], 2.2);
  hammer.rotation.z = 0.62;
  hammer.position.set(0.62, 0.1, 0);
  // Гайка калити
  const wr = rounded([[-0.09, -0.8, 0.02], [0.09, -0.8, 0.02], [0.09, 0.62, 0.08], [0.27, 0.78, 0.12], [0.27, 1.1, 0.12], [0.12, 1.22, 0.04], [0.12, 0.92, 0.03], [-0.12, 0.92, 0.03], [-0.12, 1.22, 0.04], [-0.27, 1.1, 0.12], [-0.27, 0.78, 0.12], [-0.09, 0.62, 0.08]]);
  const wrench = bake([slab(wr, 0.13, 0.03, steel), ring(0.19, 0.075, steel, [0, -0.95, 0]), slab(rounded([[-0.075, -0.66, 0.05], [0.075, -0.66, 0.05], [0.075, 0.46, 0.05], [-0.075, 0.46, 0.05]]), 0.17, 0.02, red)], 2.3);
  wrench.rotation.z = -0.62;
  wrench.position.set(-0.7, 0.06, 0.22);
  return bake([hammer, wrench], 2.2);
}

export function teddy(): Group {
  const fur = paint("#b8692c", 0.95);
  const light = paint("#f0c48c", 0.95);
  const dark = gloss("#1b120c", 0.2);
  const bow = gloss("#ff2f4e", 0.4);
  const parts: Object3D[] = [
    ball(0.56, fur, [0, 0.62, 0], [1, 1.06, 0.9]),
    ball(0.4, light, [0, 0.6, 0.2], [0.95, 1.05, 0.84]),
    ball(0.5, fur, [0, 1.5, 0.04], [1.08, 0.96, 0.95]),
    ball(0.22, light, [0, 1.38, 0.44], [1.1, 0.85, 0.8]),
    ball(0.07, dark, [0, 1.47, 0.61], [1.25, 0.85, 0.8]),
    pipe([[-0.09, 1.31, 0.6], [0, 1.27, 0.625], [0.09, 1.31, 0.6]], 0.014, dark, 12, 8),
    rod([0, 1.42, 0.62], [0, 1.28, 0.625], 0.012, dark),
    ball(0.1, bow, [0, 1.05, 0.47], [0.8, 0.8, 0.7]),
  ];
  for (const s of [-1, 1]) {
    parts.push(ball(0.19, fur, [s * 0.42, 1.88, 0], [1, 1, 0.6]), ball(0.12, light, [s * 0.42, 1.87, 0.08], [1, 1, 0.5]), ball(0.055, dark, [s * 0.19, 1.6, 0.47]));
    parts.push(ball(0.2, fur, [s * 0.58, 0.86, 0.16], [0.85, 1.5, 0.85]), ball(0.26, fur, [s * 0.4, 0.2, 0.42], [0.9, 0.85, 1.35]), ball(0.17, light, [s * 0.42, 0.22, 0.73], [1, 1, 0.4]));
    parts.push(ball(0.17, bow, [s * 0.2, 1.06, 0.45], [1.25, 0.95, 0.5]));
  }
  // Қўллар ташқарига қияроқ
  return bake(parts, 2.1);
}

export function cat(): Group {
  const fur = paint("#ff9a2e", 0.9);
  const stripe = paint("#d9650a", 0.9);
  const light = paint("#fff1dc", 0.9);
  const dark = gloss("#15110d", 0.15);
  const pink = paint("#ff7d8e", 0.6);
  const eye = gloss("#37b34a", 0.1);
  const ear = (s: number) => {
    const e = bake([slab(rounded([[-0.19, 0, 0.05], [0.19, 0, 0.05], [0.03 * s, 0.4, 0.07]]), 0.13, 0.05, fur), slab(rounded([[-0.11, 0.03, 0.03], [0.11, 0.03, 0.03], [0.02 * s, 0.28, 0.04]]), 0.04, 0.012, pink, [0, 0, 0.055])], 0.4, "height");
    e.position.set(s * 0.28, 1.72, 0.08);
    e.rotation.z = -s * 0.22;
    return e;
  };
  const parts: Object3D[] = [
    turned([[0, 0], [0.42, 0.01], [0.56, 0.16], [0.54, 0.45], [0.4, 0.85], [0.28, 1.15], [0, 1.25]], fur),
    ball(0.3, light, [0, 0.72, 0.26], [0.85, 1.35, 0.7]),
    ball(0.46, fur, [0, 1.5, 0.12], [1.08, 0.9, 0.92]),
    ear(-1),
    ear(1),
    ball(0.15, light, [-0.095, 1.36, 0.48], [1, 0.8, 0.75]),
    ball(0.15, light, [0.095, 1.36, 0.48], [1, 0.8, 0.75]),
    ball(0.045, pink, [0, 1.44, 0.6], [1.2, 0.8, 0.8]),
    pipe([[0.44, 0.12, -0.2], [0.8, 0.12, 0], [0.86, 0.3, 0.34], [0.72, 0.62, 0.42], [0.82, 0.84, 0.36]], 0.09, fur),
    ball(0.092, light, [0.82, 0.86, 0.36]),
  ];
  for (const s of [-1, 1]) {
    parts.push(ball(0.095, eye, [s * 0.2, 1.57, 0.475], [1, 1.1, 0.5]), ball(0.055, dark, [s * 0.2, 1.57, 0.515], [0.62, 1.25, 0.5]), ball(0.016, paint("#fff", 0.2), [s * 0.2 + 0.025, 1.605, 0.548]));
    parts.push(ball(0.17, light, [s * 0.2, 0.09, 0.46], [0.95, 0.65, 1.25]));
    for (const a of [-0.02, 0.05]) parts.push(rod([s * 0.2, 1.38 + a, 0.55], [s * 0.62, 1.36 + a * 3.2, 0.42], 0.007, light, 0.004, 6));
    parts.push(pipe([[s * 0.4, 1.7, 0.28], [s * 0.47, 1.56, 0.26], [s * 0.42, 1.45, 0.36]], 0.03, stripe, 14, 8));
  }
  for (const x of [-0.1, 0, 0.1]) parts.push(pipe([[x, 1.9, 0.2], [x * 0.9, 1.84, 0.38], [x * 0.8, 1.74, 0.5]], 0.026, stripe, 14, 8));
  return bake(parts, 2.1);
}

export function carton(): Group {
  const card = paint("#c98a4b", 0.85);
  const inner = paint("#a56c35", 0.9);
  const tape = paint("#f0d7a6", 0.4);
  const mark = paint("#0b8a1c", 0.7);
  const W = 1.7;
  const H = 1.1;
  const t = 0.05;
  const parts: Object3D[] = [
    box(W, t, W, 0.01, inner, [0, t / 2, 0]),
    ...[-1, 1].flatMap((s) => [box(W, H, t, 0.012, card, [0, H / 2, (s * (W - t)) / 2]), box(t, H, W, 0.012, card, [(s * (W - t)) / 2, H / 2, 0])]),
    box(W, 0.03, 0.8, 0.01, card, [0, H + 0.08, W / 2 + 0.33], [0.32, 0, 0]),
    box(W, 0.03, 0.8, 0.01, card, [0, H + 0.2, -W / 2 - 0.26], [-0.72, 0, 0]),
    box(0.7, 0.03, W, 0.01, card, [W / 2 + 0.28, H + 0.14, 0], [0, 0, 0.5]),
    box(0.7, 0.03, W, 0.01, card, [-W / 2 - 0.28, H + 0.14, 0], [0, 0, -0.5]),
    box(0.26, 0.5, 0.012, 0.004, tape, [0, H - 0.24, W / 2 + 0.004]),
    // Ичидан кўриниб турган буюмлар
    ball(0.36, gloss("#ff3b2f", 0.3), [-0.36, 1.12, 0.12]),
    box(0.5, 0.62, 0.34, 0.05, gloss("#1e6bff", 0.4), [0.36, 1.18, -0.1], [0.1, 0.4, 0.2]),
    cyl(0.12, 0.12, 0.9, gloss("#ffcf12", 0.4), [-0.1, 1.24, -0.4], [0.2, 0, 0.35]),
  ];
  for (const s of [-1, 1]) parts.push(rod([s * 0.42, 0.3, W / 2 + 0.01], [s * 0.42, 0.62, W / 2 + 0.01], 0.03, mark, 0.03, 4), slab(rounded([[-0.14, 0, 0.01], [0.14, 0, 0.01], [0, 0.2, 0.01]]), 0.02, 0, mark, [s * 0.42, 0.58, W / 2 + 0.01]));
  return bake(parts, 2.5);
}

export function gift(): Group {
  const paper = gloss("#ff2f4e", 0.35);
  const band = gloss("#ffcf12", 0.3);
  const parts: Object3D[] = [
    box(1.6, 1.15, 1.6, 0.06, paper, [0, 0.58, 0]),
    box(1.74, 0.32, 1.74, 0.07, paper, [0, 1.24, 0]),
    box(1.63, 1.17, 0.28, 0.03, band, [0, 0.585, 0]),
    box(0.28, 1.17, 1.63, 0.03, band, [0, 0.585, 0]),
    box(1.77, 0.34, 0.3, 0.03, band, [0, 1.24, 0]),
    box(0.3, 0.34, 1.77, 0.03, band, [0, 1.24, 0]),
    ball(0.15, band, [0, 1.52, 0], [1.1, 0.9, 1.1]),
  ];
  for (let i = 0; i < 4; i++) {
    const loop = bake([0, 0.05, -0.05, 0.1, -0.1].map((z) => pipe([[0, 0, z], [0.3, 0.34, z], [0.66, 0.42, z], [0.72, 0.18, z], [0.4, 0.02, z], [0, 0, z]], 0.045, band, 40, 8)), 0.74);
    loop.children[0].position.set(0, 0, 0);
    loop.position.set(0, 1.46, 0);
    loop.rotation.y = (i * Math.PI) / 2 + 0.78;
    parts.push(loop);
  }
  return bake(parts, 2.1);
}

export function camera(): Group {
  const skin = paint("#23262c", 0.85);
  const steel = chrome("#d9dde2", 0.3);
  const dark = paint("#101216", 0.4);
  const glass = new MeshPhysicalMaterial({ color: "#1b2f6b", roughness: 0.03, metalness: 0.6, clearcoat: 1 });
  const orange = gloss("#ff6200", 0.3);
  const front: Vec = [Math.PI / 2, 0, 0];
  return bake([
    box(2.1, 0.92, 0.62, 0.12, skin, [0, 0.52, 0], undefined, 5),
    box(2.12, 0.3, 0.64, 0.1, steel, [0, 1.06, 0], undefined, 5),
    box(2.12, 0.12, 0.64, 0.05, steel, [0, 0.07, 0], undefined, 5),
    box(0.66, 0.26, 0.56, 0.08, steel, [0, 1.28, 0], undefined, 5),
    box(0.36, 0.14, 0.02, 0.02, glass, [0, 1.28, 0.285]),
    cyl(0.17, 0.17, 0.14, steel, [0.72, 1.27, 0]),
    cyl(0.13, 0.13, 0.1, steel, [-0.62, 1.25, 0]),
    cyl(0.075, 0.075, 0.12, orange, [-0.88, 1.24, 0.05]),
    cyl(0.5, 0.5, 0.12, steel, [0, 0.58, 0.36], front, 56),
    cyl(0.45, 0.47, 0.36, dark, [0, 0.58, 0.54], front, 56),
    ...Array.from({ length: 28 }, (_, i) => box(0.05, 0.05, 0.15, 0.012, skin, [Math.cos((i / 28) * 6.283) * 0.465, 0.58 + Math.sin((i / 28) * 6.283) * 0.465, 0.55], [0, 0, (i / 28) * 6.283], 1)),
    ring(0.42, 0.035, steel, [0, 0.58, 0.73]),
    ring(0.4, 0.014, orange, [0, 0.58, 0.655]),
    ring(0.32, 0.05, dark, [0, 0.58, 0.72]),
    ball(0.33, glass, [0, 0.58, 0.62], [1, 1, 0.42]),
  ], 2.3);
}

/** Нарх ёрлиғи: «сотув». */
export function tag(): Group {
  const y = gloss("#ffb600", 0.35);
  const w = gloss("#ffffff", 0.35);
  const steel = chrome("#e9b63a");
  const s = rounded([[-0.62, -1.0, 0.16], [0.62, -1.0, 0.16], [0.62, 0.42, 0.14], [0.22, 0.98, 0.14], [-0.22, 0.98, 0.14], [-0.62, 0.42, 0.14]]);
  const hole = new Shape();
  hole.absarc(0, 0.62, 0.13, 0, Math.PI * 2, true);
  s.holes.push(hole);
  const coin = (x: number, yy: number, z: number, r: number) => bake([cyl(r, r, 0.11, steel, [0, 0, 0], [Math.PI / 2, 0, 0], 48), ring(r * 0.86, 0.025, steel, [0, 0, 0.055])], r * 2).translateX(x).translateY(yy).translateZ(z);
  const label = bake([slab(s, 0.18, 0.05, y), ring(0.15, 0.035, w, [0, 0.62, 0.09]), ...[-0.12, -0.38, -0.64].map((v, i) => box([0.7, 0.7, 0.42][i], 0.11, 0.03, 0.014, w, [i === 2 ? -0.14 : 0, v, 0.095])), pipe([[0, 0.62, 0.02], [0.08, 0.95, 0.12], [0.36, 1.22, 0.05], [0.62, 1.12, -0.05]], 0.035, gloss("#ff2f4e"), 30)], 2.3);
  label.rotation.z = -0.35;
  return bake([label, coin(0.86, 0.02, 0.35, 0.36), coin(0.4, -0.04, 0.62, 0.3)], 2.2);
}

/** Калит: «ижара». */
export function key(): Group {
  const blue = gloss("#1e6bff", 0.25);
  const steel = chrome("#f0c04a", 0.22);
  const bow = new Shape();
  bow.absarc(0, 0, 0.56, 0, Math.PI * 2, false);
  const h = new Shape();
  h.absarc(0, 0.2, 0.17, 0, Math.PI * 2, true);
  bow.holes.push(h);
  const blade = new Shape([[-0.13, -0.4], [0.13, -0.4], [0.13, -0.85], [0.3, -0.92], [0.3, -1.06], [0.13, -1.12], [0.13, -1.24], [0.26, -1.3], [0.26, -1.42], [0.13, -1.48], [0.13, -1.62], [0, -1.78], [-0.13, -1.62]].map(([x, y]) => new Vector2(x, y)));
  const k = bake([slab(bow, 0.26, 0.07, blue, undefined, undefined, 40), slab(blade, 0.12, 0.025, steel), ring(0.34, 0.035, steel, [0, 0.5, 0], [0, 0.5, 0])], 2.4);
  k.rotation.z = -0.62;
  return bake([k], 2.1);
}
