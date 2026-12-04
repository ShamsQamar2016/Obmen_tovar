import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import Fastify from "fastify";
import cors from "@fastify/cors";
import jwt from "@fastify/jwt";
import multipart from "@fastify/multipart";
import fstatic from "@fastify/static";
import { MAX_PHOTO_BYTES, translate } from "@obmen/shared";
import type { Config } from "./config";
import type { Db } from "./lib/db";
import { HttpError } from "./lib/errors";
import { reqLang } from "./lib/lang";
import { Serializer } from "./lib/serialize";
import { authRoutes } from "./routes/auth";
import type { Ctx } from "./routes/context";
import { itemRoutes } from "./routes/items";
import { offerRoutes } from "./routes/offers";
import { uploadRoutes } from "./routes/uploads";
import { makeStorage } from "./lib/storage";
import { noMailer, resendMailer, type Mailer } from "./lib/mail";
import { googleVerifier, type GoogleVerifier } from "./services/google";
import { userRoutes } from "./routes/users";
import { adminRoutes } from "./routes/admin";
import { isAdmin } from "./lib/admin";
import { blockedUsers } from "./lib/auth";
import { fireAndForget, type Notifier } from "./telegram/notifier";

export interface AppDeps {
  db: Db;
  cfg: Config;
  notifier: Notifier;
  logger?: boolean;
  /** Тестлар учун: Google token текширувчисини алмаштириш. */
  googleVerify?: GoogleVerifier | null;
  /** Тестлар учун: почта юборувчини алмаштириш. */
  mailer?: Mailer;
}

export async function buildApp({ db, cfg, notifier, logger = false, googleVerify, mailer }: AppDeps) {
  const app = Fastify({ logger, trustProxy: true, bodyLimit: 1024 * 1024 });

  await app.register(cors, {
    origin: cfg.corsOrigins.length ? cfg.corsOrigins : true,
    methods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
  });
  await app.register(jwt, { secret: cfg.jwtSecret });
  await app.register(multipart, { limits: { fileSize: MAX_PHOTO_BYTES, files: 1 } });
  await mkdir(cfg.uploadDir, { recursive: true });
  await app.register(fstatic, {
    root: resolve(cfg.uploadDir),
    prefix: "/uploads/",
    maxAge: "30d",
    immutable: true,
  });

  app.setErrorHandler((err, req, reply) => {
    const lang = reqLang(req);
    if (err instanceof HttpError) {
      return reply
        .code(err.statusCode)
        .send({ error: { message: translate(lang, err.key, err.params), code: err.code } });
    }
    const e = err as { statusCode?: number; message?: string; code?: string };
    if (e.statusCode === 413 || e.code === "FST_REQ_FILE_TOO_LARGE") {
      return reply.code(413).send({ error: { message: translate(lang, "err.fileTooLarge"), code: "too_large" } });
    }
    if (e.statusCode && e.statusCode < 500) {
      return reply.code(e.statusCode).send({ error: { message: translate(lang, "common.error"), code: e.code } });
    }
    req.log.error(err);
    return reply.code(500).send({ error: { message: translate(lang, "err.internal"), code: "internal" } });
  });

  const ctx: Ctx = {
    db,
    cfg,
    ser: new Serializer(cfg.publicApiUrl, (u) => isAdmin(cfg, u)),
    storage: makeStorage(cfg, db),
    googleVerify: googleVerify !== undefined ? googleVerify : cfg.googleClientId ? googleVerifier(cfg.googleClientId) : null,
    notifier,
    mailer: mailer ?? (cfg.mail ? resendMailer(cfg.mail.resendApiKey, cfg.mail.from) : noMailer),
    emit: (events) => fireAndForget(notifier, events, (e) => app.log.error(e, "notification failed")),
  };

  app.get("/health", async () => ({ ok: true }));
  await app.register(async (s) => authRoutes(s, ctx));
  await app.register(async (s) => userRoutes(s, ctx));
  await app.register(async (s) => itemRoutes(s, ctx));
  await app.register(async (s) => offerRoutes(s, ctx));
  await app.register(async (s) => uploadRoutes(s, ctx));
  await app.register(async (s) => adminRoutes(s, ctx));

  // Блокланганлар рўйхатини хотирага юклаймиз (requireAuth шуни текширади).
  blockedUsers.clear();
  for (const u of await db.user.findMany({ where: { isBlocked: true }, select: { id: true } })) blockedUsers.add(u.id);

  return { app, ctx };
}
