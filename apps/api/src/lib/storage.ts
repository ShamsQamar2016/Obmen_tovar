import { createHash, randomBytes } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
import type { CloudinaryCfg, Config } from "../config";
import type { Db } from "./db";
import { badRequest } from "./errors";

/*
 * Расмларни сақлаш.
 * - CLOUDINARY_URL берилган бўлса — Cloudinary'га.
 * - Акс ҳолда PHOTO_STORAGE=db (асосий йўл) — ўз базамизга. Render'нинг пулсиз тарифида
 *   диск ҳар қайта ишга тушганда тозаланади, база эса сақланиб қолади.
 * - PHOTO_STORAGE=disk — сервер дискига (UPLOAD_DIR).
 */

export const IMAGE_EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/heic": "heic",
};

const FOLDER = "obmen_tovar";
// Юклашда катта расмларни кичрайтирамиз: энг узун томони 1600px.
const INCOMING = "c_limit,h_1600,w_1600";
// Кўрсатишда: браузерга мос формат ва сифат (WebP/AVIF), трафик камаяди.
const DELIVERY = "f_auto,q_auto";

export interface Storage {
  /** Расмни сақлайди ва унинг манзилини қайтаради (базага шу ёзилади). */
  save(data: Buffer, mime: string, prefix?: string): Promise<string>;
  /** Манзил шу сервис сақлаган расмга тегишлими? (бегона ҳаволаларни рад этиш учун) */
  owns(url: string): boolean;
}

const LOCAL_RE = /^\/uploads\/[A-Za-z0-9_.-]+$/;
export const DB_PHOTO_RE = /^\/photos\/([a-f0-9]{32})\.jpg$/;

/**
 * Расмни кичрайтиради: телефон буриб олган расмни тўғрилайди, энг узун томони 1600px,
 * JPEG 80% (одатда 4–8 МБ ли расм 150–300 КБ бўлади). Расм бўлмаса — 400 хато.
 */
export async function optimizeImage(data: Buffer): Promise<Buffer> {
  try {
    return await sharp(data, { failOn: "none" })
      .rotate()
      .resize(1600, 1600, { fit: "inside", withoutEnlargement: true })
      .flatten({ background: "#ffffff" })
      .jpeg({ quality: 80, mozjpeg: true })
      .toBuffer();
  } catch {
    throw badRequest("err.badFileType", "bad_type");
  }
}

/** Рўйхат учун кичик расм (эни `w` px). Очиб бўлмаса — расмнинг ўзи қайтади. */
export async function thumbnail(data: Buffer, w: number): Promise<Buffer> {
  try {
    return await sharp(data, { failOn: "none" }).resize(w, w * 2, { fit: "inside", withoutEnlargement: true }).jpeg({ quality: 74, mozjpeg: true }).toBuffer();
  } catch {
    return data;
  }
}

export function dbStorage(db: Db): Storage {
  return {
    // data — optimizeImage() дан ўтган JPEG (ёки Telegram аватари, у ҳам JPEG).
    async save(jpeg) {
      const id = randomBytes(16).toString("hex");
      await db.photo.create({ data: { id, mime: "image/jpeg", data: new Uint8Array(jpeg), size: jpeg.length } });
      return `/photos/${id}.jpg`;
    },
    // Базага ўтишдан олдинги /uploads/ расмлари ҳам ҳақиқий деб қолади.
    owns: (url) => DB_PHOTO_RE.test(url) || LOCAL_RE.test(url),
  };
}

export function localStorage(dir: string): Storage {
  return {
    async save(data, mime, prefix = "") {
      const name = `${prefix}${Date.now().toString(36)}-${randomBytes(8).toString("hex")}.${IMAGE_EXT[mime] ?? "jpg"}`;
      await mkdir(dir, { recursive: true });
      await writeFile(join(dir, name), data);
      return `/uploads/${name}`;
    },
    owns: (url) => LOCAL_RE.test(url),
  };
}

/** Cloudinary имзоси: параметрлар алифбо тартибида + махфий калит, SHA-1. */
export function cloudinarySignature(params: Record<string, string>, secret: string): string {
  const str = Object.keys(params)
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join("&");
  return createHash("sha1").update(str + secret).digest("hex");
}

export function cloudinaryStorage(c: CloudinaryCfg, fetchFn: typeof fetch = fetch): Storage {
  const base = `https://res.cloudinary.com/${c.cloudName}/image/upload/`;
  const ownRe = new RegExp(`^${base.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&")}[A-Za-z0-9_,./-]+$`);
  return {
    async save(data, mime) {
      const params: Record<string, string> = {
        folder: FOLDER,
        timestamp: String(Math.floor(Date.now() / 1000)),
        transformation: INCOMING,
      };
      // iPhone'нинг HEIC расмларини браузерлар кўрсата олмайди — JPG'га ўгирамиз.
      if (mime === "image/heic") params.format = "jpg";
      const form = new FormData();
      for (const [k, v] of Object.entries(params)) form.append(k, v);
      form.append("api_key", c.apiKey);
      form.append("signature", cloudinarySignature(params, c.apiSecret));
      form.append("file", new Blob([new Uint8Array(data)], { type: mime }), `photo.${IMAGE_EXT[mime] ?? "jpg"}`);

      const res = await fetchFn(`https://api.cloudinary.com/v1_1/${c.cloudName}/image/upload`, { method: "POST", body: form });
      const json = (await res.json().catch(() => ({}))) as { secure_url?: string; error?: { message?: string } };
      if (!res.ok || !json.secure_url) {
        throw new Error(`Cloudinary upload failed (${res.status}): ${json.error?.message ?? "unknown error"}`);
      }
      // .../image/upload/v123/obmen_tovar/x.jpg → .../image/upload/f_auto,q_auto/v123/obmen_tovar/x.jpg
      return json.secure_url.startsWith(base) ? base + DELIVERY + "/" + json.secure_url.slice(base.length) : json.secure_url;
    },
    // Эски (Cloudinary'гача юкланган) /uploads/ расмлари ҳам ҳақиқий деб қолади.
    owns: (url) => ownRe.test(url) || DB_PHOTO_RE.test(url) || LOCAL_RE.test(url),
  };
}

export function makeStorage(cfg: Config, db: Db): Storage {
  if (cfg.cloudinary) return cloudinaryStorage(cfg.cloudinary);
  return cfg.photoStorage === "disk" ? localStorage(cfg.uploadDir) : dbStorage(db);
}

/**
 * Сақланган расмнинг ўзини ўқийди (AI текшируви учун). url — базадаги кўринишда:
 * /photos/x.jpg, /uploads/x.jpg ёки Cloudinary манзили. Топилмаса — null.
 */
export async function readPhoto(
  url: string,
  deps: { db: Db; uploadDir: string; storage: Storage; fetchFn?: typeof fetch },
): Promise<Buffer | null> {
  try {
    const m = DB_PHOTO_RE.exec(url);
    if (m) {
      const p = await deps.db.photo.findUnique({ where: { id: m[1] } });
      return p ? Buffer.from(p.data) : null;
    }
    if (LOCAL_RE.test(url)) return await readFile(join(deps.uploadDir, url.slice("/uploads/".length)));
    if (url.startsWith("https://") && deps.storage.owns(url)) {
      const res = await (deps.fetchFn ?? fetch)(url);
      return res.ok ? Buffer.from(await res.arrayBuffer()) : null;
    }
  } catch {
    return null;
  }
  return null;
}
