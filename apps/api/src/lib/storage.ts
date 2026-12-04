import { createHash, randomBytes } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { CloudinaryCfg, Config } from "../config";

/*
 * Расмларни сақлаш.
 * - CLOUDINARY_URL берилган бўлса — Cloudinary'га (Render'нинг пулсиз тарифида диск
 *   ҳар қайта ишга тушганда тозаланади, расмлар йўқолмаслиги учун шу керак).
 * - Акс ҳолда — сервернинг ўз дискига (UPLOAD_DIR), локал ишлаш ва тестлар учун.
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
    owns: (url) => ownRe.test(url) || LOCAL_RE.test(url),
  };
}

export function makeStorage(cfg: Config): Storage {
  return cfg.cloudinary ? cloudinaryStorage(cfg.cloudinary) : localStorage(cfg.uploadDir);
}
