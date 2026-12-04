import type { FastifyInstance } from "fastify";
import { requireAuth } from "../lib/auth";
import { absUrl } from "../lib/serialize";
import { IMAGE_EXT } from "../lib/storage";
import { HttpError, badRequest } from "../lib/errors";
import type { Ctx } from "./context";

export async function uploadRoutes(app: FastifyInstance, { cfg, storage }: Ctx) {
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
}
