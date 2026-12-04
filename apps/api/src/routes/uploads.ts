import { randomBytes } from "node:crypto";
import { createWriteStream } from "node:fs";
import { mkdir, unlink } from "node:fs/promises";
import { join } from "node:path";
import { pipeline } from "node:stream/promises";
import type { FastifyInstance } from "fastify";
import { requireAuth } from "../lib/auth";
import { absUrl } from "../lib/serialize";
import { HttpError, badRequest } from "../lib/errors";
import type { Ctx } from "./context";

const EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/heic": "heic",
};

export async function uploadRoutes(app: FastifyInstance, { cfg }: Ctx) {
  await mkdir(cfg.uploadDir, { recursive: true });

  app.post("/uploads", { preHandler: requireAuth }, async (req, reply) => {
    const file = await req.file();
    if (!file) throw badRequest("Файл юборилмади");
    const ext = EXT[file.mimetype];
    if (!ext) throw badRequest("Фақат JPG, PNG, WEBP ёки HEIC расм юклаш мумкин", "bad_type");

    const name = `${Date.now().toString(36)}-${randomBytes(8).toString("hex")}.${ext}`;
    const path = join(cfg.uploadDir, name);
    await pipeline(file.file, createWriteStream(path));
    if (file.file.truncated) {
      await unlink(path).catch(() => {});
      throw new HttpError(413, "Расм ҳажми жуда катта (энг кўпи 8 МБ)", "too_large");
    }
    const url = `/uploads/${name}`;
    reply.code(201);
    return { url, absoluteUrl: absUrl(cfg.publicApiUrl, url) };
  });
}
