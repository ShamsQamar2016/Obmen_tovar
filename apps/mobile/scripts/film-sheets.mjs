/*
 * Сайтдаги айланувчи буюмлар видеосини (apps/web/public/film/hero.webm) илова учун кадрлар варағига айлантиради.
 * Ўрнатилган иловада видео қисми йўқ, шунинг учун src/components/Film.tsx кадрларни ўзи навбатма-навбат кўрсатади.
 * Ҳар варақда 3x4 кадр, фақат буюмлар ҳаракатланадиган жойи; атрофи битта тинч расмда (hero.webp).
 *   ART_TOOLS=<sharp ўрнатилган папка> node apps/mobile/scripts/film-sheets.mjs   (ffmpeg ҳам керак)
 */
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const sharp = createRequire(join(resolve(process.env.ART_TOOLS ?? "art-tools"), "package.json"))("sharp");
const src = resolve(here, "../../web/public/film/hero.webm");
const out = resolve(here, "../assets/film");
const FPS = 20;
const SECONDS = 12;
const COLS = 3;
const ROWS = 4;
const [W, H] = [720, 600];
const BOX = { left: 64, top: 76, width: 656, height: 448 };

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
const tmp = mkdtempSync(join(tmpdir(), "film-"));
execFileSync("ffmpeg", ["-v", "error", "-i", src, "-vf", `fps=${FPS}`, join(tmp, "%03d.png")]);
const files = readdirSync(tmp).sort().slice(0, FPS * SECONDS);
await sharp(join(tmp, files[0])).webp({ quality: 82, effort: 6 }).toFile(join(out, "hero.webp"));
const per = COLS * ROWS;
let total = 0;
for (let k = 0; k * per < files.length; k++) {
  const cells = await Promise.all(files.slice(k * per, (k + 1) * per).map((f) => sharp(join(tmp, f)).extract(BOX).png().toBuffer()));
  const { size } = await sharp({ create: { width: BOX.width * COLS, height: BOX.height * ROWS, channels: 3, background: "#fff" } })
    .composite(cells.map((input, i) => ({ input, left: (i % COLS) * BOX.width, top: Math.floor(i / COLS) * BOX.height })))
    .webp({ quality: Number(process.env.Q ?? 52), effort: 6 })
    .toFile(join(out, `hero-${String(k).padStart(2, "0")}.webp`));
  total += size;
}
writeFileSync(join(out, "hero.json"), JSON.stringify({ width: W, height: H, x: BOX.left, y: BOX.top, w: BOX.width, h: BOX.height, cols: COLS, rows: ROWS, frames: files.length, ms: SECONDS * 1000 }) + "\n");
rmSync(tmp, { recursive: true, force: true });
console.log(`${files.length} кадр, ${Math.ceil(files.length / per)} варақ, ${(total / 1024).toFixed(0)} KB`);
