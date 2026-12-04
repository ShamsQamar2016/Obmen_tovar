import type { FastifyInstance } from "fastify";
import { requireAuth } from "../lib/auth";
import { absUrl } from "../lib/serialize";
import { DB_PHOTO_RE, IMAGE_EXT } from "../lib/storage";
import { HttpError, badRequest, notFound } from "../lib/errors";
import type { Ctx } from "./context";

export async function uploadRoutes(app: FastifyInstance, { cfg, storage, db }: Ctx) {
  app.post("/uploads", { preHandler: requireAuth }, async (req, reply) => {
    const file = await req.file();
    if (!file) throw badRequest("err.noFile");
    if (!IMAGE_EXT[file.mimetype]) throw badRequest("err.badFileType", "bad_type");

    // Ҳажм чегарасидан ошса, toBuffer() FST_REQ_FILE_TOO_LARGE хатосини беради (413).
    const data = await file.toBuffer();
    if (file.file.truncated) throw new HttpError(413, "err.fileTooLarge", "too_large");

    const url = await storage.save(data, file.mimetype);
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
