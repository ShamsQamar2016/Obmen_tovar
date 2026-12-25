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
import { indexNow, indexNowEnabled, noIndexNow, type IndexNow } from "./lib/indexnow";
import { feedbackRoutes } from "./routes/feedback";
import { searchRoutes } from "./routes/searches";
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
import { aiRoutes } from "./routes/ai";
import { claudeAi, type AiClient } from "./services/ai";
import { AiModeration } from "./services/ai-moderation";
import { ItemTranslator } from "./services/translator";
import { requestLang } from "./lib/request-lang";
import { relayedIp, relayKey } from "./relay";
import { isAdmin } from "./lib/admin";
import { AppReleaseNotifier, cachedLatest, githubLatest, type LatestRelease } from "./lib/app-release";
import { blockedUsers } from "./lib/auth";
import { appReleaseRoutes } from "./routes/app-release";
import { channelRoutes } from "./routes/channel";
import { fireAndForget, type Notifier, type NotifyEvent } from "./telegram/notifier";

export interface AppDeps {
  db: Db;
  cfg: Config;
  notifier: Notifier;
  logger?: boolean;
  /** Тестлар учун: Google token текширувчисини алмаштириш. */
  googleVerify?: GoogleVerifier | null;
  /** Тестлар учун: почта юборувчини алмаштириш. */
  mailer?: Mailer;
  /** Тестлар учун: AI мижозини алмаштириш (null — ўчиқ). */
  ai?: AiClient | null;
  indexNow?: IndexNow;
  /** Тестлар учун: охирги APK версиясини GitHub ўрнига бошқа манбадан олиш. */
  latestRelease?: LatestRelease;
}

export async function buildApp({ db, cfg, notifier, logger = false, googleVerify, mailer, ai, indexNow: indexNowDep, latestRelease }: AppDeps) {
  const app = Fastify({ logger, trustProxy: true, bodyLimit: 1024 * 1024 });

  await app.register(cors, {
    origin: cfg.corsOrigins.length ? cfg.corsOrigins : true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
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

  // Эски onrender.com манзилидаги кўприкдан келган сўровда фойдаланувчининг ўз IP манзили олинади (чекловлар учун).
  const relay = relayKey(cfg.jwtSecret);
  app.addHook("onRequest", (req, _reply, done) => {
    const ip = relayedIp(req.headers, relay);
    if (ip) req.raw.headers["x-forwarded-for"] = ip;
    done();
  });

  // Сўров тили сериализаторга етиб бориши учун (эълон таржимаси шу тилда қўшилади).
  app.addHook("onRequest", (req, _reply, done) => requestLang.run(reqLang(req), done));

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

  const storage = makeStorage(cfg, db);
  const emit = (events: NotifyEvent[]) => fireAndForget(notifier, events, (e) => app.log.error(e, "notification failed"));
  const aiClient = ai !== undefined ? ai : cfg.ai ? claudeAi(cfg.ai.apiKey, cfg.ai.model, cfg.ai.translateModel) : null;
  const latestApk = cachedLatest(latestRelease ?? githubLatest(cfg.githubRepo));
  const ctx: Ctx = {
    db,
    cfg,
    ser: new Serializer(cfg.publicApiUrl, (u) => isAdmin(cfg, u)),
    storage,
    googleVerify: googleVerify !== undefined ? googleVerify : cfg.googleClientId ? googleVerifier(cfg.googleClientId) : null,
    notifier,
    mailer: mailer ?? (cfg.mail ? resendMailer(cfg.mail.resendApiKey, cfg.mail.from) : noMailer),
    emit,
    ai: aiClient,
    indexNow:
      indexNowDep ?? (indexNowEnabled(cfg.publicWebUrl) ? indexNow(cfg.publicWebUrl, (e) => app.log.warn(e, "indexnow failed")) : noIndexNow),
    appRelease: new AppReleaseNotifier({
      db,
      notifier,
      latest: latestRelease ?? githubLatest(cfg.githubRepo),
      onError: (e) => app.log.warn(e, "app release notification failed"),
    }),
    aiModeration: new AiModeration({ db, cfg, ai: aiClient, storage, emit, onError: (e) => app.log.error(e, "ai moderation failed") }),
    latestApk,
    translator: new ItemTranslator({ db, ai: aiClient, onError: (e) => app.log.warn(e, "item translation failed") }),
  };

  app.get("/health", async () => ({ ok: true }));
  await app.register(async (s) => authRoutes(s, ctx));
  await app.register(async (s) => userRoutes(s, ctx));
  await app.register(async (s) => itemRoutes(s, ctx));
  await app.register(async (s) => offerRoutes(s, ctx));
  await app.register(async (s) => uploadRoutes(s, ctx));
  await app.register(async (s) => adminRoutes(s, ctx));
  await app.register(async (s) => aiRoutes(s, ctx));
  await app.register(async (s) => feedbackRoutes(s, ctx));
  await app.register(async (s) => searchRoutes(s, ctx));
  await app.register(async (s) => appReleaseRoutes(s, ctx));
  await app.register(async (s) => channelRoutes(s, ctx));

  // Блокланганлар рўйхатини хотирага юклаймиз (requireAuth шуни текширади).
  blockedUsers.clear();
  for (const u of await db.user.findMany({ where: { isBlocked: true }, select: { id: true } })) blockedUsers.add(u.id);

  return { app, ctx };
}
