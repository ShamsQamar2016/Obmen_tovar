/*
 * 3D буюмлардан тайёр расмлар (src/art/*.webp) чизади: тоифа белгилари, занжир ва бош саҳифа расми.
 * Браузер керак эмас. Фақат буюмлар ўзгарганда ишлатилади; асбоблари лойиҳага кирмайди:
 *   mkdir art-tools && npm --prefix art-tools i gl@10.0.0-rc.3 sharp esbuild
 *   ART_TOOLS=$PWD/art-tools xvfb-run -a node apps/web/scripts/render-art.mjs
 */
import { createRequire } from "node:module";
import { mkdirSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const tools = createRequire(join(resolve(process.env.ART_TOOLS ?? "art-tools"), "package.json"));
const { createCanvas } = tools("gl");
const sharp = tools("sharp");
const { build } = tools("esbuild");
const root = resolve(here, "../../..");
const out = join(here, "../src/art");
mkdirSync(out, { recursive: true });

const { outputFiles } = await build({
  entryPoints: [join(here, "art-entry.ts")],
  bundle: true,
  write: false,
  platform: "node",
  format: "cjs",
  alias: { "@obmen/shared": join(root, "packages/shared/src/index.ts") },
});
globalThis.self = globalThis;
const mod = { exports: {} };
new Function("module", "exports", "require", outputFiles[0].text)(mod, mod.exports, tools);
const canvas = (w, h) => {
  const c = createCanvas(w, h);
  c.addEventListener ??= () => {};
  c.removeEventListener ??= () => {};
  return c;
};
const save = async (px, w, h, to, name, quality = 80) => {
  // Чеккадаги рангсиз нуқталар қораймасин: WebGL ранглари alpha'га кўпайтирилган, sharp эса тозасини кутади.
  for (let i = 0; i < px.length; i += 4) {
    const a = px[i + 3];
    if (a && a < 255) for (let k = 0; k < 3; k++) px[i + k] = Math.min(255, Math.round((px[i + k] * 255) / a));
  }
  const f = join(out, `${name}.webp`);
  await sharp(Buffer.from(px.buffer), { raw: { width: w, height: h, channels: 4 } }).flip().resize(to).webp({ quality, alphaQuality: 90, effort: 6 }).toFile(f);
  console.log(name, `${(statSync(f).size / 1024).toFixed(1)} KB`);
};

const S = 768;
const icons = [
  ["electronics", "laptop", -0.45], ["phones", "phone", -0.5], ["clothes", "tshirt", -0.3], ["home", "teapot", -0.3], ["furniture", "sofa", -0.45], ["transport", "car", -0.65],
  ["kids", "teddy", -0.35], ["sport", "football", -0.45], ["books", "books", -0.4], ["tools", "tools", -0.25], ["hobby", "guitar", -0.5], ["pets", "cat", -0.35], ["other", "carton", -0.4],
  ["free", "gift", -0.5], ["sale", "tag", -0.25], ["rent", "key", -0.2], ["swap", "emblem", -0.25], ["camera", "camera", -0.45],
];
const px = mod.exports.drawIcons(canvas(S, S), S, icons.map(([, name, yaw]) => ({ name, yaw })));
for (let i = 0; i < icons.length; i++) await save(px[i], S, S, 192, icons[i][0]);

const chain = [["paperclip", -0.35], ["teapot", -0.35], ["headphones", -0.5], ["guitar", -0.4], ["bicycle", -0.45], ["laptop", -0.35], ["car", -0.6], ["house", -0.5]];
const cp = mod.exports.drawIcons(canvas(S, S), S, chain.map(([name, yaw]) => ({ name, yaw })));
for (let i = 0; i < chain.length; i++) await save(cp[i], S, S, 320, `chain-${chain[i][0]}`);

const [W, H] = [2240, 2000];
const stages = mod.exports.drawStages(canvas(W, H), W, H);
for (let i = 0; i < stages.length; i++) await save(stages[i], W, H, 960, `stage-${i}`, 78);
