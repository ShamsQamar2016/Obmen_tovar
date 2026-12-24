/*
 * Илова учун: тинч турганда буюмлар ўз ўқида секин айланади. Жонли 3D йўқ, шунинг учун ҳар буюм кадрма-кадр
 * чизилади. Кадрда фақат буюм ва унинг сояси қолади, супа эса битта умумий расмда (stage-empty).
 * Ҳар буюм бир марта, ўнг томонда чизилади; чапда ҳам шу кадрлар силжитиб кўрсатилади (SwapStage.tsx).
 * Скрепка фақат чапда бўлади, уй эса охирида супа ўртасида ҳам туради (8-варақ).
 *   ART_TOOLS=$PWD/art-tools xvfb-run -a node apps/web/scripts/render-spins.mjs [0,1,…,8]
 */
import { createRequire } from "node:module";
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const tools = createRequire(join(resolve(process.env.ART_TOOLS ?? "art-tools"), "package.json"));
const { createCanvas } = tools("gl");
const sharp = tools("sharp");
const { build } = tools("esbuild");
const root = resolve(here, "../../..");
const out = join(root, "apps/mobile/assets/art");
mkdirSync(out, { recursive: true });

const { outputFiles } = await build({
  entryPoints: [join(here, "spins-entry.ts")],
  bundle: true,
  write: false,
  platform: "node",
  format: "cjs",
  alias: { "@obmen/shared": join(root, "packages/shared/src/index.ts") },
  nodePaths: [join(resolve(process.env.ART_TOOLS ?? "art-tools"), "node_modules")],
});
globalThis.self = globalThis;
const mod = { exports: {} };
new Function("module", "exports", "require", outputFiles[0].text)(mod, mod.exports, tools);

const [W, H] = [720, 642];
const K = 2;
const FRAMES = Number(process.env.FRAMES ?? 80);
/** Битта варақдаги энг кўп нуқта: оддий телефон хотираси оғирлашмасин (4 байтдан — 27 МБ). */
const MAX = 7e6;
const Q = Number(process.env.Q ?? 52);
const dataFile = join(out, "spins.json");

const LAST = mod.exports.STEPS;
const names = process.argv[2] ? process.argv[2].split(",").map(Number) : Array.from({ length: LAST + 2 }, (_, i) => i);

for (const name of names) {
  // 0 — скрепка (чапда), 1…7 — ўнгда, 8 — уй супа ўртасида.
  const [step, side] = name === 0 ? [0, "left"] : name > LAST ? [LAST, "left"] : [name - 1, "right"];
  const [w, h] = [W * K, H * K];
  const c = createCanvas(w, h);
  c.addEventListener ??= () => {};
  c.removeEventListener ??= () => {};
  let empty = null;
  let full = null;
  const cuts = [];
  let [x0, y0, x1, y1] = [W, H, 0, 0];
  // K×K нуқтани биттага йиғади (шаффофликка кўпайтирилган ҳолда), пастдан юқорига айлантиради.
  const down = (px) => {
    const o = new Float32Array(W * H * 4);
    for (let y = 0; y < h; y++) {
      const oy = H - 1 - ((y / K) | 0);
      for (let x = 0; x < w; x++) {
        const a = (oy * W + ((x / K) | 0)) * 4;
        const b = (y * w + x) * 4;
        for (let k = 0; k < 4; k++) o[a + k] += px[b + k];
      }
    }
    for (let i = 0; i < o.length; i++) o[i] /= K * K * 255;
    return o;
  };
  mod.exports.drawSpin(c, w, h, step, side, FRAMES, (kind, raw) => {
    const px = down(raw);
    if (kind === "empty") return void (empty = px);
    if (kind === "full") return void (full = px);
    // full = кесма + empty × (1 − a): кесманинг ранги ва шаффофлиги шундан топилади.
    const cut = Buffer.alloc(W * H * 4);
    for (let i = 0; i < W * H; i++) {
      const p = i * 4;
      const diff = Math.max(...[0, 1, 2, 3].map((k) => Math.abs(full[p + k] - empty[p + k])));
      let a = px[p + 3];
      if (a < 0.01 && diff < 0.012) continue;
      if (empty[p + 3] < 0.999) a = Math.max(a, (full[p + 3] - empty[p + 3]) / Math.max(1e-3, 1 - empty[p + 3]));
      for (let k = 0; k < 3; k++) if (empty[p + k] > 0.04) a = Math.max(a, 1 - full[p + k] / empty[p + k]);
      a = Math.min(1, a);
      if (a < 0.012) continue;
      for (let k = 0; k < 3; k++) cut[p + k] = Math.round(255 * Math.min(1, Math.max(0, (full[p + k] - empty[p + k] * (1 - a)) / a)));
      cut[p + 3] = Math.round(a * 255);
      if (cut[p + 3] > 6) {
        const x = i % W;
        const y = (i / W) | 0;
        x0 = Math.min(x0, x);
        x1 = Math.max(x1, x + 1);
        y0 = Math.min(y0, y);
        y1 = Math.max(y1, y + 1);
      }
    }
    cuts.push(cut);
  });
  // Четларда бир нуқта бўш жой: қўшни кадр кўриниб қолмасин.
  x0 = Math.max(0, x0 - 2);
  y0 = Math.max(0, y0 - 2);
  x1 = Math.min(W, x1 + 2);
  y1 = Math.min(H, y1 + 2);
  const [cw, ch] = [x1 - x0, y1 - y0];
  const cols = Math.max(1, Math.round(Math.sqrt((FRAMES * ch) / cw)));
  const rows = Math.ceil(FRAMES / cols);
  const f1 = Math.min(1, Math.sqrt(MAX / (cw * ch * FRAMES)));
  const [sw, sh] = [Math.round(cw * f1), Math.round(ch * f1)];
  const cells = await Promise.all(cuts.map((b) => sharp(b, { raw: { width: W, height: H, channels: 4 } }).extract({ left: x0, top: y0, width: cw, height: ch }).resize(sw, sh, { fit: "fill" }).png().toBuffer()));
  const f = join(out, `spin-${name}.webp`);
  await sharp({ create: { width: sw * cols, height: sh * rows, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite(cells.map((input, i) => ({ input, left: (i % cols) * sw, top: Math.floor(i / cols) * sh })))
    .webp({ quality: Q, alphaQuality: 60, effort: 6 })
    .toFile(f);
  if (name === 0 || name > LAST) {
    const e = Buffer.alloc(W * H * 4);
    for (let i = 0; i < W * H * 4; i += 4) {
      const a = empty[i + 3];
      for (let k = 0; k < 3; k++) e[i + k] = a ? Math.min(255, Math.round((empty[i + k] / a) * 255)) : 0;
      e[i + 3] = Math.round(a * 255);
    }
    await sharp(e, { raw: { width: W, height: H, channels: 4 } }).webp({ quality: 84, alphaQuality: 90, effort: 6 }).toFile(join(out, name === 0 ? "stage-empty.webp" : "stage-last.webp"));
  }
  const data = { width: W, height: H, frames: FRAMES, cells: existsSync(dataFile) ? JSON.parse(readFileSync(dataFile, "utf8")).cells : [] };
  data.cells[name] = { x: x0, y: y0, w: cw, h: ch, cols };
  writeFileSync(dataFile, JSON.stringify(data) + "\n");
  console.log(name, `${cw}x${ch} → ${sw}x${sh} cols ${cols}`, `${(statSync(f).size / 1024).toFixed(0)} KB`, `${((sw * cols * sh * rows * 4) / 1048576).toFixed(0)} MB`);
}
