import { CurvePath, LineCurve3, MeshPhysicalMaterial, MeshStandardMaterial, Vector3, type Curve, type Group, type Object3D } from "three";
import { bake, ball, box, chrome, cyl, fitTexture, gloss, mix, outline, paint, pattern, pipe, pipeAlong, rgb, ring, rod, rounded, slab, taper, turned, type Vec } from "./kit";

/*
 * Алмашув занжиридаги буюмлар: скрепкадан уйгача. Ҳаммаси шу ерда коддан ясалади.
 * Ҳар бири ерда (y = 0) туради, олди томони +z га қараган.
 */

/** Текис чизиқ ва ярим айланалардан иборат 2D йўл → 3D сим. */
class Flat extends CurvePath<Vector3> {
  arc(cx: number, cy: number, r: number, from: number, to: number, z = 0) {
    const n = 14;
    let prev: Vector3 | null = null;
    for (let i = 0; i <= n; i++) {
      const a = from + ((to - from) * i) / n;
      const p = new Vector3(cx + Math.cos(a) * r, cy + Math.sin(a) * r, z);
      if (prev) this.add(new LineCurve3(prev, p));
      prev = p;
    }
    return this;
  }
  line(x0: number, y0: number, x1: number, y1: number) {
    this.add(new LineCurve3(new Vector3(x0, y0, 0), new Vector3(x1, y1, 0)));
    return this;
  }
}

export function paperclip(color = "#e8261d"): Group {
  const m = gloss(color, 0.22);
  const P = Math.PI;
  const c = new Flat();
  c.line(-0.45, 0.4, -0.45, -0.7).arc(0, -0.7, 0.45, P, 2 * P).line(0.45, -0.7, 0.45, 0.82).arc(0.09, 0.82, 0.36, 0, P).line(-0.27, 0.82, -0.27, -0.5).arc(0, -0.5, 0.27, P, 2 * P).line(0.27, -0.5, 0.27, 0.42);
  const wire = pipeAlong(c as unknown as Curve<Vector3>, 0.066, m, 320, 18);
  const g = bake([wire, ball(0.066, m, [-0.45, 0.4, 0]), ball(0.066, m, [0.27, 0.42, 0])], 1.7);
  return g;
}

/** Чойнак ва пиёла: кўк-оқ пахта нақши. */
export function teapot(): Group {
  const blue = rgb("#1233a8");
  const deep = rgb("#0a1c6b");
  const white = rgb("#fdfcf7");
  const gold = rgb("#e9b63a");
  const cotton = (n: number, vMid: number, size: number) =>
    pattern(1024, 512, (u, v) => {
      const d = Math.abs(v - vMid);
      if (Math.abs(d - 0.235) < 0.009 || Math.abs(d - 0.265) < 0.004) return gold;
      if (d > 0.27) return d > 0.4 ? white : mix(blue, deep, (d - 0.27) * 4);
      // Ҳар бўлакда битта пахта гули: оқ чаноқ, баргчалар ва икки ёнида ярим ой.
      const cell = (u * n) % 1;
      const x = (cell - 0.5) / size;
      const y = ((v - vMid) * 2.1) / size;
      const petal = (px: number, py: number, a: number, rx: number, ry: number) => {
        const c = Math.cos(a);
        const s = Math.sin(a);
        const X = (x - px) * c + (y - py) * s;
        const Y = -(x - px) * s + (y - py) * c;
        return (X * X) / (rx * rx) + (Y * Y) / (ry * ry);
      };
      const boll = Math.min(petal(0, 0.2, 0, 0.26, 0.34), petal(-0.26, 0.06, 0.6, 0.24, 0.33), petal(0.26, 0.06, -0.6, 0.24, 0.33), petal(0, -0.08, 0, 0.3, 0.24));
      if (boll < 1) return boll > 0.8 ? mix(white, rgb("#b9c8ff"), 0.6) : white;
      const leaf = Math.min(petal(-0.38, -0.36, 0.7, 0.28, 0.11), petal(0.38, -0.36, -0.7, 0.28, 0.11), petal(0, -0.46, 0, 0.07, 0.24));
      if (leaf < 1) return gold;
      const e = Math.min(cell, 1 - cell);
      const dot = (e * e) / 0.0016 + (y * y) / 0.05;
      if (dot < 1) return white;
      const dots = Math.min(((e * e) / 0.0005 + ((y - 0.5) * (y - 0.5)) / 0.012), ((e * e) / 0.0005 + ((y + 0.5) * (y + 0.5)) / 0.012));
      if (dots < 1) return gold;
      return mix(blue, deep, d * 1.6);
    });
  const glaze = (map: ReturnType<typeof pattern>) => new MeshPhysicalMaterial({ map, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.05 });
  const body = glaze(cotton(6, 0.5, 0.42));
  const cup = glaze(cotton(6, 0.52, 0.42));
  const b = gloss("#1233a8", 0.2);
  const w = gloss("#fdfcf7", 0.2);
  const y = gloss("#e9b63a", 0.25);
  return bake(
    [
      turned([[0.36, 0], [0.4, 0.05], [0.62, 0.2], [0.78, 0.5], [0.76, 0.78], [0.56, 1.02], [0.38, 1.1], [0.36, 1.16]], body),
      cyl(0.37, 0.37, 0.03, y, [0, 1.16, 0]),
      turned([[0.37, 1.17], [0.35, 1.23], [0.2, 1.33], [0.07, 1.37], [0.05, 1.4]], b),
      ball(0.085, y, [0, 1.45, 0]),
      cyl(0.36, 0.38, 0.05, w, [0, 0.015, 0]),
      taper([[0.62, 0.36, 0], [0.92, 0.46, 0], [1.05, 0.74, 0], [1.16, 1.02, 0], [1.3, 1.12, 0]], [0.2, 0.17, 0.115, 0.082, 0.075], b),
      ring(0.078, 0.02, y, [1.29, 1.115, 0], [0, Math.PI / 2, -0.62]),
      pipe([[-0.6, 0.98, 0], [-0.86, 1.12, 0], [-1.12, 0.98, 0], [-1.14, 0.64, 0], [-0.94, 0.36, 0], [-0.7, 0.3, 0]], 0.062, b),
      ...[turned([[0.17, 0], [0.18, 0.05], [0.3, 0.13], [0.42, 0.34], [0.45, 0.42], [0.43, 0.42], [0.39, 0.33], [0.26, 0.14], [0, 0.1]], cup)].map((m) => {
        m.position.set(0.98, 0, 0.72);
        return m;
      }),
    ],
    2.15,
  );
}

export function headphones(): Group {
  const shell = gloss("#ff6200", 0.3);
  const dark = paint("#1b1d22", 0.75);
  const soft = paint("#2a2d34", 0.9);
  const steel = chrome();
  const parts: Object3D[] = [];
  // Бош тасмаси: ташқи ёй + ичидаги юмшоқ қисми.
  const arc = (r: number, from = 0.12) => Array.from({ length: 13 }, (_, i): Vec => {
    const a = Math.PI * from + (Math.PI * (1 - 2 * from) * i) / 12;
    return [Math.cos(a) * r, 1.15 + Math.sin(a) * r * 1.12, 0];
  });
  for (const z of [-0.09, 0, 0.09]) parts.push(pipe(arc(0.94), 0.062, shell).translateZ(z));
  for (const z of [-0.07, 0, 0.07]) parts.push(pipe(arc(0.85, 0.2), 0.055, soft).translateZ(z));
  for (const s of [-1, 1]) {
    parts.push(rod([s * 0.875, 1.5, 0], [s * 0.93, 1.02, 0], 0.035, steel));
    parts.push(pipe([[s * 0.93, 1.06, 0], [s * 0.99, 1.0, 0.22], [s * 0.98, 0.72, 0.36]], 0.032, steel));
    parts.push(pipe([[s * 0.93, 1.06, 0], [s * 0.99, 1.0, -0.22], [s * 0.98, 0.72, -0.36]], 0.032, steel));
    const cup = [cyl(0.42, 0.45, 0.12, shell), cyl(0.36, 0.42, 0.08, shell, [0, 0.1, 0]), cyl(0.2, 0.2, 0.03, steel, [0, 0.145, 0]), cyl(0.165, 0.165, 0.04, dark, [0, 0.15, 0]), ring(0.33, 0.125, soft, [0, -0.13, 0], [Math.PI / 2, 0, 0]), cyl(0.32, 0.32, 0.05, dark, [0, -0.09, 0])];
    const g = bake(cup, 0.94);
    g.children[0].position.set(0, 0, 0);
    g.rotation.z = -s * (Math.PI / 2) + s * 0.1;
    g.position.set(s * 0.92, 0.62, 0);
    g.scale.set(1, 1, 1.12);
    parts.push(g);
  }
  return bake(parts, 1.95);
}

export function guitar(): Group {
  const half: [number, number][] = [[0, -1.02], [0.36, -0.98], [0.62, -0.74], [0.66, -0.42], [0.5, -0.12], [0.42, 0.08], [0.47, 0.32], [0.42, 0.56], [0.22, 0.68], [0, 0.69]];
  const shape = outline([...half, ...half.slice(1, -1).reverse().map(([x, y]): [number, number] => [-x, y])]);
  const top = pattern(256, 256, (u, v) => {
    const x = (u - 0.5) * 1.4;
    const y = (v - 0.5) * 1.8 - 0.05;
    const e = Math.hypot(x / 0.66, (y + 0.02) / 0.95);
    const grain = Math.sin(x * 120 + Math.sin(y * 3) * 1.5) * 5;
    const c = e < 0.62 ? mix(rgb("#ffb545"), rgb("#f08418"), e / 0.62) : mix(rgb("#f08418"), rgb("#7a1407"), (e - 0.62) / 0.32);
    return [c[0] + grain, c[1] + grain * 0.6, c[2]];
  });
  fitTexture(top, -0.7, -1.07, 1.4, 1.8);
  const face = new MeshPhysicalMaterial({ map: top, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.06 });
  const side = gloss("#6b1a08", 0.35);
  const cream = paint("#f6e7c6", 0.4);
  const black = paint("#17110d", 0.4);
  const wood = gloss("#3a1c0e", 0.4);
  const steel = chrome();
  const parts = [
    slab(shape, 0.3, 0.05, side),
    slab(shape, 0.05, 0.02, face, [0, 0, 0.145], [0, 0, 0]),
    ring(0.215, 0.018, cream, [0, 0.12, 0.175]),
    ring(0.25, 0.01, black, [0, 0.12, 0.172]),
    cyl(0.2, 0.2, 0.012, black, [0, 0.12, 0.172], [Math.PI / 2, 0, 0]),
    box(0.46, 0.1, 0.05, 0.02, wood, [0, -0.55, 0.19]),
    box(0.3, 0.025, 0.035, 0.01, cream, [0, -0.54, 0.225]),
    slab(outline([[0.27, 0.1], [0.42, -0.02], [0.4, -0.3], [0.26, -0.34], [0.22, -0.12]]), 0.012, 0.004, black, [0, 0, 0.176]),
    box(0.17, 1.42, 0.1, 0.04, wood, [0, 1.18, 0.13]),
    box(0.165, 1.62, 0.03, 0.008, black, [0, 1.08, 0.195]),
    slab(rounded([[-0.1, 0, 0.03], [0.1, 0, 0.03], [0.14, 0.42, 0.05], [0, 0.47, 0.1], [-0.14, 0.42, 0.05]]), 0.07, 0.015, side, [0, 1.87, 0.13]),
    box(0.17, 0.03, 0.05, 0.01, cream, [0, 1.88, 0.2]),
  ];
  for (let i = 1; i < 15; i++) parts.push(box(0.165, 0.012, 0.012, 0.004, steel, [0, 1.88 - 1.62 * (1 - Math.pow(2, -i / 9)), 0.214], undefined, 1));
  for (const f of [2, 4, 6, 8]) parts.push(cyl(0.018, 0.018, 0.006, cream, [0, 1.88 - 1.62 * (1 - Math.pow(2, -(f + 0.5) / 9)), 0.212], [Math.PI / 2, 0, 0], 16));
  for (let i = 0; i < 6; i++) {
    const x = (i - 2.5) * 0.026;
    parts.push(rod([x * 1.5, -0.54, 0.245], [x, 1.89, 0.228], 0.0042, steel, 0.0042, 6));
    const s = i < 3 ? -1 : 1;
    const y = 1.98 + (i % 3) * 0.115;
    parts.push(rod([s * 0.1, y, 0.13], [s * 0.21, y, 0.13], 0.014, steel, 0.014, 10), box(0.05, 0.05, 0.03, 0.014, cream, [s * 0.225, y, 0.13]), cyl(0.016, 0.016, 0.06, steel, [s * 0.075, y, 0.18], [Math.PI / 2, 0, 0], 12));
  }
  return bake(parts, 2.35);
}

export function bicycle(color = "#0a62ff"): Group {
  const frame = gloss(color, 0.2);
  const rubber = paint("#16171a", 0.85);
  const steel = chrome();
  const leather = paint("#7a3a16", 0.55);
  const white = gloss("#ffffff", 0.3);
  const R = 0.62;
  const rear: Vec = [-0.98, R, 0];
  const front: Vec = [1.0, R, 0];
  const bb: Vec = [-0.12, 0.52, 0];
  const seat: Vec = [-0.42, 1.36, 0];
  const headT: Vec = [0.66, 1.42, 0];
  const headB: Vec = [0.74, 1.14, 0];
  const parts: Object3D[] = [];
  for (const w of [rear, front]) {
    parts.push(ring(R - 0.035, 0.043, rubber, w), ring(R - 0.085, 0.022, steel, w), cyl(0.045, 0.045, 0.16, steel, w, [Math.PI / 2, 0, 0], 20));
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const b = a + (i % 2 ? 0.45 : -0.45);
      const z = i % 4 < 2 ? 0.055 : -0.055;
      parts.push(rod([w[0] + Math.cos(b) * 0.04, w[1] + Math.sin(b) * 0.04, z], [w[0] + Math.cos(a) * (R - 0.09), w[1] + Math.sin(a) * (R - 0.09), 0], 0.0055, steel, 0.0055, 5));
    }
    // Қанотлар
    const from = w === front ? 0.42 : 0.3;
    const pts = Array.from({ length: 12 }, (_, i): Vec => {
      const a = Math.PI * (from + ((w === front ? 0.62 : 0.72) * i) / 11);
      return [w[0] + Math.cos(a) * (R + 0.055), w[1] + Math.sin(a) * (R + 0.055), 0];
    });
    for (const z of [-0.035, 0, 0.035]) parts.push(pipe(pts, 0.016, white, 40, 8).translateZ(z));
  }
  parts.push(
    rod(seat, bb, 0.043, frame),
    rod([-0.39, 1.27, 0], [0.68, 1.36, 0], 0.043, frame),
    rod(bb, headB, 0.052, frame),
    rod([0.63, 1.5, 0], [0.76, 1.07, 0], 0.056, frame),
    rod([-0.42, 1.36, 0], [-0.49, 1.6, 0], 0.028, steel),
    // Эгар
    slab(outline([[-0.34, 0.15], [-0.3, -0.15], [0.02, -0.07], [0.3, -0.035], [0.34, 0], [0.3, 0.035], [0.02, 0.07]]), 0.11, 0.045, leather, [-0.44, 1.64, 0], [-Math.PI / 2, 0, 0]),
    // Рул
    rod([0.63, 1.48, 0], [0.58, 1.72, 0], 0.028, steel),
    pipe([[0.34, 1.86, 0.34], [0.5, 1.88, 0.31], [0.62, 1.8, 0.2], [0.6, 1.73, 0], [0.62, 1.8, -0.2], [0.5, 1.88, -0.31], [0.34, 1.86, -0.34]], 0.024, steel),
    rod([0.44, 1.875, 0.325], [0.24, 1.845, 0.355], 0.038, leather),
    rod([0.44, 1.875, -0.325], [0.24, 1.845, -0.355], 0.038, leather),
    // Чироқ
    ball(0.085, steel, [0.8, 1.45, 0], [0.85, 1, 1]),
    cyl(0.078, 0.078, 0.02, new MeshStandardMaterial({ color: "#fff3b0", emissive: "#ffd34d", emissiveIntensity: 0.7, roughness: 0.2 }), [0.865, 1.45, 0], [0, 0, Math.PI / 2]),
    // Педаллар
    cyl(0.17, 0.17, 0.02, steel, [bb[0], bb[1], 0.09], [Math.PI / 2, 0, 0]),
    ring(0.17, 0.014, rubber, [bb[0], bb[1], 0.09]),
    cyl(0.05, 0.05, 0.24, steel, bb, [Math.PI / 2, 0, 0], 20),
    rod([bb[0], bb[1], 0.13], [bb[0] + 0.2, bb[1] - 0.2, 0.15], 0.02, steel),
    rod([bb[0], bb[1], -0.13], [bb[0] - 0.2, bb[1] + 0.2, -0.15], 0.02, steel),
    box(0.17, 0.035, 0.1, 0.012, rubber, [bb[0] + 0.2, bb[1] - 0.2, 0.22]),
    box(0.17, 0.035, 0.1, 0.012, rubber, [bb[0] - 0.2, bb[1] + 0.2, -0.22]),
    cyl(0.075, 0.075, 0.03, steel, [rear[0], rear[1], 0.09], [Math.PI / 2, 0, 0], 20),
    rod([rear[0], rear[1] + 0.075, 0.09], [bb[0], bb[1] + 0.17, 0.09], 0.009, rubber, 0.009, 6),
    rod([rear[0], rear[1] - 0.075, 0.09], [bb[0], bb[1] - 0.17, 0.09], 0.009, rubber, 0.009, 6),
  );
  for (const z of [0.062, -0.062]) {
    parts.push(rod([rear[0], rear[1], z], [bb[0], bb[1], z * 0.7], 0.022, frame), rod([rear[0], rear[1], z], [seat[0] + 0.02, seat[1] - 0.12, z * 0.4], 0.019, frame));
    parts.push(pipe([[0.755, 1.09, 0], [0.79, 0.98, z], [0.88, 0.76, z], [front[0], front[1], z]], 0.026, frame, 24));
  }
  return bake(parts, 2.5);
}

export function laptop(): Group {
  const alu = new MeshStandardMaterial({ color: "#c9d0d8", roughness: 0.32, metalness: 0.85 });
  const dark = paint("#14161b", 0.5);
  const key = paint("#23262d", 0.6);
  const wall = pattern(512, 320, (u, v) => {
    // Экрандаги манзара: тонг, тоғлар ва кўл.
    const hill = (x: number, a: number, b: number, c: number) => a + Math.sin(x * b + c) * 0.07 + Math.sin(x * b * 2.7 + c * 2) * 0.03;
    const sun = Math.hypot((u - 0.68) * 1.6, v - 0.62);
    if (v < hill(u, 0.2, 5, 1)) return mix(rgb("#0b4a3a"), rgb("#0f7a4a"), v * 4);
    if (v < hill(u, 0.36, 7, 3)) return mix(rgb("#1d6fa5"), rgb("#3aa0c9"), v * 2);
    if (v < hill(u, 0.52, 9, 0.4)) return mix(rgb("#6a62c9"), rgb("#b08be0"), v * 1.6);
    if (sun < 0.13) return rgb("#fff4c2");
    return mix(mix(rgb("#ffb46b"), rgb("#ff6f91"), (v - 0.5) * 2), rgb("#ffe08a"), Math.max(0, 1 - sun * 2.4));
  });
  const screen = new MeshStandardMaterial({ color: "#000000", emissive: "#ffffff", emissiveMap: wall, emissiveIntensity: 0.95, roughness: 0.25 });
  const W = 2.1;
  const D = 1.4;
  const parts: Object3D[] = [box(W, 0.075, D, 0.035, alu, [0, 0.04, 0]), box(1.86, 0.012, 0.66, 0.02, dark, [0, 0.076, -0.2]), box(0.66, 0.006, 0.4, 0.03, paint("#b3bac3", 0.35, 0.6), [0, 0.079, 0.42])];
  for (let r = 0; r < 5; r++) {
    const n = r === 4 ? 7 : 13;
    let x = -0.9;
    for (let i = 0; i < n; i++) {
      const w = r === 4 ? (i === 3 ? 0.72 : 0.17) : 0.115;
      parts.push(box(w, 0.022, 0.1, 0.014, key, [x + w / 2, 0.086, -0.44 + r * 0.122], undefined, 1));
      x += w + (r === 4 ? 0.012 : 0.0252);
    }
  }
  const lid = bake([box(W, 1.38, 0.05, 0.025, alu, [0, 0.69, 0]), box(W - 0.05, 1.33, 0.012, 0.02, dark, [0, 0.69, 0.026])], W);
  lid.children[0].position.y = 0;
  const glass = box(W - 0.14, 1.2, 0.006, 0.002, screen, [0, 0.71, 0.034], undefined, 1);
  // Экран юзасига расмни тўғри ётқизиш: олд томон uv'си 0..1.
  const p = glass.geometry.attributes.position;
  const uv = glass.geometry.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / (W - 0.14) + 0.5, p.getY(i) / 1.2 + 0.5);
  lid.add(glass);
  lid.position.set(0, 0.07, -0.68);
  lid.rotation.x = -0.27;
  parts.push(lid);
  return bake(parts, 2.1);
}

export function car(color = "#0fa8c9"): Group {
  const body = gloss(color, 0.16);
  const glass = new MeshPhysicalMaterial({ color: "#0d1720", roughness: 0.06, metalness: 0.4, clearcoat: 1 });
  const rubber = paint("#15161a", 0.85);
  const steel = chrome();
  const black = paint("#1c1e23", 0.6);
  const white = gloss("#fffaf0", 0.2);
  const lamp = new MeshStandardMaterial({ color: "#fffbe6", emissive: "#fff0b8", emissiveIntensity: 0.6, roughness: 0.15 });
  const red = new MeshStandardMaterial({ color: "#d3121b", emissive: "#a00810", emissiveIntensity: 0.5, roughness: 0.2 });
  // Ён кўриниш (x — узунлик, олди ўнгда); ғилдирак ўйиқлари билан.
  const low = rounded([[-1.62, 0.36, 0.1], [-1.66, 0.8, 0.22], [-1.5, 1.0, 0.16], [0.72, 1.02, 0.2], [1.5, 0.9, 0.24], [1.66, 0.62, 0.18], [1.64, 0.34, 0.1], [1.4, 0.3, 0.02], [1.36, 0.56, 0.12], [1.2, 0.72, 0.18], [0.84, 0.72, 0.18], [0.68, 0.56, 0.12], [0.64, 0.3, 0.02], [-0.62, 0.3, 0.02], [-0.66, 0.56, 0.12], [-0.82, 0.72, 0.18], [-1.18, 0.72, 0.18], [-1.34, 0.56, 0.12], [-1.38, 0.3, 0.02]]);
  const cabin = rounded([[-1.4, 0.98, 0.04], [-1.12, 1.56, 0.24], [-0.7, 1.66, 0.3], [0.1, 1.62, 0.26], [0.72, 1.0, 0.06]]);
  const roof = rounded([[-1.18, 1.5, 0.04], [-1.05, 1.62, 0.12], [-0.68, 1.7, 0.3], [0.08, 1.66, 0.22], [0.2, 1.56, 0.04], [0.06, 1.6, 0.1], [-0.68, 1.63, 0.3], [-1.02, 1.56, 0.1]]);
  const parts = [
    slab(low, 1.5, 0.13, body, undefined, undefined, 20, 8),
    slab(cabin, 1.26, 0.12, glass, undefined, undefined, 20, 8),
    slab(roof, 1.24, 0.02, white),
    box(3.1, 0.14, 1.3, 0.05, black, [0, 0.32, 0]),
  ];
  // Томнинг оқ қопламаси
  parts.push(box(1.02, 0.07, 1.12, 0.035, white, [-0.44, 1.665, 0], [0, 0, 0.03]));
  for (const s of [-1, 1]) {
    // Устунлар ва эшик чизиғи
    const z = s * 0.622;
    parts.push(box(0.075, 0.62, 0.03, 0.012, body, [-0.42, 1.3, s * 0.622]), rod([0.62, 1.03, s * 0.575], [0.08, 1.6, s * 0.575], 0.03, body), rod([-1.33, 1.03, s * 0.575], [-1.08, 1.56, s * 0.575], 0.034, body));
    parts.push(rod([-1.42, 0.985, s * 0.7], [0.66, 0.985, s * 0.7], 0.016, steel));
    parts.push(rod([-0.42, 0.44, s * 0.748], [-0.42, 0.96, s * 0.742], 0.006, black), rod([0.52, 0.44, s * 0.748], [0.6, 0.96, s * 0.74], 0.006, black));
    parts.push(box(0.17, 0.03, 0.03, 0.012, steel, [-0.24, 0.84, s * 0.765]));
    parts.push(box(0.16, 0.11, 0.07, 0.03, body, [0.6, 1.1, s * 0.78]), rod([0.6, 1.03, z], [0.6, 1.08, s * 0.76], 0.018, steel));
    parts.push(cyl(0.135, 0.135, 0.07, steel, [1.6, 0.74, s * 0.5], [0, 0, -Math.PI / 2 + 0.12]), cyl(0.112, 0.112, 0.08, lamp, [1.61, 0.74, s * 0.5], [0, 0, -Math.PI / 2 + 0.12]));
    parts.push(box(0.05, 0.2, 0.17, 0.03, red, [-1.64, 0.76, s * 0.56]));
    for (const x of [-1.0, 1.02]) {
      const w: Vec = [x, 0.33, s * 0.63];
      parts.push(ring(0.235, 0.1, rubber, w), cyl(0.215, 0.215, 0.17, rubber, w, [Math.PI / 2, 0, 0]), cyl(0.2, 0.2, 0.02, steel, [x, 0.33, s * 0.72], [Math.PI / 2, 0, 0]), ring(0.2, 0.02, steel, [x, 0.33, s * 0.725]), ball(0.075, white, [x, 0.33, s * 0.72], [1, 1, 0.5], 20));
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        parts.push(cyl(0.022, 0.022, 0.012, black, [x + Math.cos(a) * 0.145, 0.33 + Math.sin(a) * 0.145, s * 0.734], [Math.PI / 2, 0, 0], 10));
      }
    }
  }
  parts.push(
    box(0.1, 0.13, 1.36, 0.05, steel, [1.66, 0.44, 0]),
    box(0.1, 0.13, 1.36, 0.05, steel, [-1.68, 0.44, 0]),
    box(0.04, 0.13, 0.62, 0.03, black, [1.645, 0.7, 0]),
    ...[-0.03, 0.03].map((y) => box(0.05, 0.016, 0.6, 0.006, steel, [1.65, 0.7 + y, 0])),
    box(0.02, 0.09, 0.36, 0.01, white, [1.715, 0.44, 0]),
  );
  return bake(parts, 2.75);
}

export function house(): Group {
  const wall = paint("#ffe9c4", 0.85);
  const stone = paint("#c9b79b", 0.9);
  const tile = gloss("#cf2f12", 0.5);
  const wood = paint("#8a4a1e", 0.6);
  const door = gloss("#0b7d3b", 0.3);
  const frame = paint("#ffffff", 0.4);
  const pane = new MeshStandardMaterial({ color: "#1f6f9e", emissive: "#0c3b5c", emissiveIntensity: 0.5, roughness: 0.08, metalness: 0.35 });
  const leaf = paint("#1f8a2c", 0.8);
  const leaf2 = paint("#49b03a", 0.8);
  const grass = paint("#3f9f33", 0.9);
  const brass = chrome("#e9b63a");
  const parts: Object3D[] = [box(2.9, 0.1, 2.3, 0.05, grass, [0, 0.05, 0]), box(2.1, 0.12, 1.5, 0.03, stone, [0, 0.14, 0]), box(2.0, 1.55, 1.4, 0.03, wall, [0, 0.95, 0])];
  // Фронтон (учбурчак девор)
  const H = 1.72;
  parts.push(slab(rounded([[-0.7, 0, 0.001], [0.7, 0, 0.001], [0, 0.72, 0.001]]), 1.96, 0, wall, [0, H, 0], [0, Math.PI / 2, 0]));
  // Черепица: ҳар қаторда ярим айлана плиткалар
  const slope = Math.atan2(0.72, 0.7);
  const len = 1.2;
  for (const s of [-1, 1]) {
    const dir = [Math.cos(slope), -Math.sin(slope)];
    for (let r = 0; r < 7; r++) {
      const d = 0.06 + r * 0.166;
      for (let i = 0; i < 15; i++) {
        const x = -1.1 + (i + 0.5) * (2.2 / 15);
        const m = cyl(0.076, 0.084, 0.21, tile, [x, H + 0.76 + dir[1] * d + 0.045, s * dir[0] * d], [s * (Math.PI / 2 - slope), 0, 0], 10);
        m.scale.set(1, 1, 0.62);
        m.rotation.x = s * (Math.PI / 2 - slope) + s * 0.07;
        if (s < 0) m.rotation.x = -(Math.PI / 2 - slope) - 0.07;
        parts.push(m);
      }
    }
    parts.push(box(2.24, 0.05, len, 0.01, wood, [0, H + 0.76 - Math.sin(slope) * (len / 2) - 0.01, s * Math.cos(slope) * (len / 2)], [s * slope, 0, 0]));
  }
  parts.push(rod([-1.13, H + 0.8, 0], [1.13, H + 0.8, 0], 0.075, tile));
  parts.push(box(0.26, 0.7, 0.26, 0.02, stone, [0.6, H + 0.72, -0.32]), box(0.34, 0.08, 0.34, 0.02, wood, [0.6, H + 1.08, -0.32]));
  const windowAt = (x: number, y: number, z: number, ry = 0, w = 0.32, h = 0.42) => {
    const g = bake([box(w + 0.1, h + 0.1, 0.06, 0.015, frame, [0, 0, 0]), box(w, h, 0.02, 0.004, pane, [0, 0, 0.03]), box(0.03, h, 0.03, 0.006, frame, [0, 0, 0.04]), box(w, 0.03, 0.03, 0.006, frame, [0, 0.03, 0.04]), box(w + 0.18, 0.05, 0.14, 0.015, wood, [0, -h / 2 - 0.06, 0.05])], h + 0.18, "height");
    g.position.set(x, y - h / 2 - 0.09, z);
    g.rotation.y = ry;
    return g;
  };
  parts.push(windowAt(-0.62, 1.36, 0.71), windowAt(0, 1.36, 0.71), windowAt(0.62, 1.36, 0.71), windowAt(-0.62, 0.66, 0.71), windowAt(0.66, 0.66, 0.71), windowAt(1.01, 1.36, 0, Math.PI / 2), windowAt(1.01, 0.66, 0.3, Math.PI / 2), windowAt(-1.01, 1.36, 0, -Math.PI / 2), windowAt(-1.01, 0.66, 0.3, -Math.PI / 2));
  // Уй айланиб туради: орқа девори ҳам бўш қолмасин.
  for (const x of [-0.62, 0, 0.62]) parts.push(windowAt(x, 1.36, -0.71, Math.PI), windowAt(x, 0.66, -0.71, Math.PI));
  parts.push(
    box(0.42, 0.78, 0.05, 0.02, door, [0, 0.6, 0.71]),
    box(0.52, 0.86, 0.03, 0.01, frame, [0, 0.63, 0.7]),
    ball(0.025, brass, [0.14, 0.58, 0.745]),
    box(0.24, 0.24, 0.02, 0.01, pane, [0, 0.8, 0.735]),
    box(0.8, 0.07, 0.34, 0.02, tile, [0, 1.06, 0.86], [0.22, 0, 0]),
    rod([-0.35, 0.2, 0.98], [-0.35, 1.03, 0.98], 0.025, frame),
    rod([0.35, 0.2, 0.98], [0.35, 1.03, 0.98], 0.025, frame),
    box(0.7, 0.07, 0.34, 0.02, stone, [0, 0.14, 0.92]),
    box(0.4, 0.02, 0.2, 0.005, stone, [0, 0.105, 1.1]),
  );
  for (const [x, z, r, m] of [[-1.2, 0.8, 0.2, leaf], [-0.95, 0.94, 0.15, leaf2], [1.18, 0.85, 0.18, leaf2], [0.93, 0.95, 0.13, leaf]] as const) parts.push(ball(r, m, [x, 0.1 + r * 0.7, z], [1, 0.9, 1], 18));
  // Дарахт
  parts.push(rod([1.24, 0.1, -0.55], [1.24, 0.95, -0.55], 0.055, wood, 0.04), ball(0.36, leaf, [1.24, 1.2, -0.55], [1, 1.1, 1], 20), ball(0.25, leaf2, [1.1, 1.46, -0.45], undefined, 18), ball(0.22, leaf2, [1.34, 1.05, -0.3], undefined, 18));
  return bake(parts, 2.7);
}

