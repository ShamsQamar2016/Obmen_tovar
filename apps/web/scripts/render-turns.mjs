/*
 * Илова учун алмашув ҳаракати: 3D саҳнани кадрма-кадр чизиб, ҳар алмашувни икки варақ (4x4 кадр) қилиб сақлайди.
 * Иловада жонли 3D йўқ, шунинг учун у шу кадрларни кетма-кет кўрсатади (apps/mobile/src/components/SwapStage.tsx).
 * Асбоблари render-art.mjs'даги билан бир хил (ART_TOOLS), фақат three ҳам керак:
 *   ART_TOOLS=$PWD/art-tools xvfb-run -a node apps/web/scripts/render-turns.mjs
 */
import { createRequire } from "node:module";
import { mkdirSync, statSync, writeFileSync } from "node:fs";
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
  entryPoints: [join(here, "turns-entry.ts")],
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

const [W, H] = [480, 428];
const K = 2;
const COLS = 4;
const PER = 16;
const FRAMES = PER * 2;
const only = process.argv[2] ? process.argv[2].split(",").map(Number) : null;
let total = 0;
for (let step = 0; step < mod.exports.STEPS; step++) {
  if (only && !only.includes(step)) continue;
  const c = createCanvas(W * K, H * K);
  c.addEventListener ??= () => {};
  c.removeEventListener ??= () => {};
  const frames = [];
  mod.exports.drawTurn(c, W * K, H * K, step, FRAMES, (px) => {
    for (let i = 0; i < px.length; i += 4) {
      const a = px[i + 3];
      if (a && a < 255) for (let k = 0; k < 3; k++) px[i + k] = Math.min(255, Math.round((px[i + k] * 255) / a));
    }
    frames.push(px);
  });
  const small = await Promise.all(frames.map((px) => sharp(Buffer.from(px.buffer), { raw: { width: W * K, height: H * K, channels: 4 } }).flip().resize(W, H).png().toBuffer()));
  for (let sheet = 0; sheet < 2; sheet++) {
    const f = join(out, `turn-${step}-${sheet}.webp`);
    await sharp({ create: { width: W * COLS, height: H * (PER / COLS), channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
      .composite(small.slice(sheet * PER, (sheet + 1) * PER).map((input, i) => ({ input, left: (i % COLS) * W, top: Math.floor(i / COLS) * H })))
      .webp({ quality: 56, alphaQuality: 50, effort: 6 })
      .toFile(f);
    total += statSync(f).size;
    console.log(`turn-${step}-${sheet}`, `${(statSync(f).size / 1024).toFixed(0)} KB`);
  }
}
// Кадрларнинг вақти (мс): илова уларни шу маромда алмаштиради.
const ms = (step) => mod.exports.times(step, FRAMES).map((t) => Math.round(t * 1000));
writeFileSync(join(out, "turns.json"), JSON.stringify({ width: W, height: H, cols: COLS, perSheet: PER, times: Array.from({ length: mod.exports.STEPS }, (_, i) => ms(i)) }) + "\n");
console.log("total", `${(total / 1024).toFixed(0)} KB`);
