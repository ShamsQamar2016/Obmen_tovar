import { THUMB } from "@obmen/shared";
import type { FastifyInstance } from "fastify";
import { requireAuth } from "../lib/auth";
import { absUrl } from "../lib/serialize";
import { DB_PHOTO_RE, optimizeImage, thumbnail } from "../lib/storage";
import { HttpError, badRequest, notFound } from "../lib/errors";
import type { Ctx } from "./context";

/**
 * Телефонлар расм турини ҳар хил айтади: image/jpg, image/heif, баъзан application/octet-stream ёки бўш.
 * Шунинг учун турига эмас, файлнинг ўзига қараймиз: sharp очолмаса — расм эмас.
 */
const acceptable = (mime: string) => !mime || mime.startsWith("image/") || mime === "application/octet-stream";

const FOREVER = "public, max-age=31536000, immutable";
const WIDTHS: readonly number[] = Object.values(THUMB);
/** Хотирада турадиган кичик расмлар сони (640px ≈ 40 КБ: жами 10 МБ атрофида). */
const THUMB_CACHE = 250;

export async function uploadRoutes(app: FastifyInstance, { cfg, storage, db }: Ctx) {
  app.post("/uploads", { preHandler: requireAuth }, async (req, reply) => {
    const file = await req.file();
    if (!file) throw badRequest("err.noFile");
    if (!acceptable(file.mimetype)) throw badRequest("err.badFileType", "bad_type");

    // Ҳажм чегарасидан ошса, toBuffer() FST_REQ_FILE_TOO_LARGE хатосини беради (413).
    const data = await file.toBuffer();
    if (file.file.truncated) throw new HttpError(413, "err.fileTooLarge", "too_large");

    // Ҳамма расм бир хил: тўғриланган, 1600px гача, JPEG.
    const url = await storage.save(await optimizeImage(data), "image/jpeg");
    reply.code(201);
    return { url, absoluteUrl: absUrl(cfg.publicApiUrl, url) };
  });

  const thumbs = new Map<string, Promise<Buffer>>();
  /** Кичрайтирилган расм: бир марта тайёрланади, кейин хотирадан берилади (энг эскиси чиқиб кетади). */
  function thumbOf(id: string, w: number, data: () => Promise<Uint8Array | null>): Promise<Buffer> {
    const key = `${id}:${w}`;
    const hit = thumbs.get(key);
    if (hit) {
      thumbs.delete(key);
      thumbs.set(key, hit);
      return hit;
    }
    const made = data().then((d) => {
      if (!d) throw notFound();
      return thumbnail(Buffer.from(d), w);
    });
    thumbs.set(key, made);
    made.catch(() => thumbs.delete(key));
    if (thumbs.size > THUMB_CACHE) thumbs.delete(thumbs.keys().next().value!);
    return made;
  }

  // Базадаги расмни бериш. Манзил ўзгармайди, шунинг учун браузер ва Telegram уни узоқ кешлайди.
  app.get<{ Params: { file: string }; Querystring: { w?: string } }>("/photos/:file", async (req, reply) => {
    const m = DB_PHOTO_RE.exec(`/photos/${req.params.file}`);
    if (!m) throw notFound();
    const load = () => db.photo.findUnique({ where: { id: m[1] } });
    const w = Number(req.query.w);
    if (WIDTHS.includes(w)) {
      const small = await thumbOf(m[1], w, async () => (await load())?.data ?? null);
      return reply.header("content-type", "image/jpeg").header("cache-control", FOREVER).send(small);
    }
    const photo = await load();
    if (!photo) throw notFound();
    return reply.header("content-type", photo.mime).header("cache-control", FOREVER).send(Buffer.from(photo.data));
  });
}
