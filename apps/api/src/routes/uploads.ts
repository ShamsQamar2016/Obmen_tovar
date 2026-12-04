import type { FastifyInstance } from "fastify";
import { requireAuth } from "../lib/auth";
import { absUrl } from "../lib/serialize";
import { DB_PHOTO_RE, optimizeImage } from "../lib/storage";
import { HttpError, badRequest, notFound } from "../lib/errors";
import type { Ctx } from "./context";

/**
 * Телефонлар расм турини ҳар хил айтади: image/jpg, image/heif, баъзан application/octet-stream ёки бўш.
 * Шунинг учун турига эмас, файлнинг ўзига қараймиз: sharp очолмаса — расм эмас.
 */
const acceptable = (mime: string) => !mime || mime.startsWith("image/") || mime === "application/octet-stream";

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

  // Базадаги расмни бериш. Манзил ўзгармайди, шунинг учун браузер ва Telegram уни узоқ кешлайди.
  app.get<{ Params: { file: string } }>("/photos/:file", async (req, reply) => {
    const m = DB_PHOTO_RE.exec(`/photos/${req.params.file}`);
    if (!m) throw notFound();
    const photo = await db.photo.findUnique({ where: { id: m[1] } });
    if (!photo) throw notFound();
    return reply
      .header("content-type", photo.mime)
      .header("cache-control", "public, max-age=31536000, immutable")
      .send(Buffer.from(photo.data));
  });
}
