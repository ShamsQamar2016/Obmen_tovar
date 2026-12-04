import type { FastifyInstance } from "fastify";
import { LANGS } from "@obmen/shared";
import { z } from "zod";
import { requireAuth, userId } from "../lib/auth";
import { HttpError } from "../lib/errors";
import { parse } from "../lib/validate";
import { pollLogin, startLogin } from "../services/auth";
import { upsertGoogleUser } from "../services/google";
import type { Ctx } from "./context";

const TOKEN_TTL = "60d";

export async function authRoutes(app: FastifyInstance, { db, cfg, ser, googleVerify }: Ctx) {
  app.post("/auth/telegram/start", async () => {
    if (!cfg.telegram.username && !cfg.devLogin) {
      throw new HttpError(503, "err.telegramNotConfigured", "telegram_not_configured");
    }
    return startLogin(db, cfg.telegram.username);
  });

  app.get("/auth/telegram/status", async (req) => {
    const { token } = parse(z.object({ token: z.string().min(10).max(64) }), req.query);
    const r = await pollLogin(db, token);
    if (r.status !== "ok") return r;
    const jwt = app.jwt.sign({ sub: r.user.id }, { expiresIn: TOKEN_TTL });
    return { status: "ok", token: jwt, user: ser.me(r.user) };
  });

  /** Кирган фойдаланувчи (масалан, Google орқали) ўз ҳисобига Telegram'ни улайди. */
  app.post("/auth/telegram/link", { preHandler: requireAuth }, async (req) => {
    if (!cfg.telegram.username) throw new HttpError(503, "err.telegramNotConfigured", "telegram_not_configured");
    return startLogin(db, cfg.telegram.username, userId(req));
  });

  /** Google орқали кириш/рўйхатдан ўтиш: сайтдаги Google тугмаси берган ID token. */
  app.post("/auth/google", async (req) => {
    if (!googleVerify) throw new HttpError(503, "err.googleNotConfigured", "google_not_configured");
    const { credential } = parse(z.object({ credential: z.string().min(20).max(5000) }), req.body);
    let profile;
    try {
      profile = await googleVerify(credential);
    } catch (e) {
      req.log.warn({ err: e }, "google token rejected");
      throw new HttpError(401, "err.googleInvalid", "google_invalid");
    }
    const { user, created } = await upsertGoogleUser(db, profile);
    const jwt = app.jwt.sign({ sub: user.id }, { expiresIn: TOKEN_TTL });
    return { status: "ok", token: jwt, user: ser.me(user), created };
  });

  /** Фақат локал синов учун: Telegram'сиз исм билан кириш. */
  app.post("/auth/dev", async (req) => {
    if (!cfg.devLogin) throw new HttpError(404, "err.notFound", "not_found");
    const { name, lang } = parse(
      z.object({ name: z.string().trim().min(2).max(60), lang: z.enum(LANGS).optional() }),
      req.body,
    );
    const user =
      (await db.user.findFirst({ where: { name, telegramId: null } })) ??
      (await db.user.create({ data: { name, city: "tashkent_city", lang: lang ?? "uz" } }));
    const jwt = app.jwt.sign({ sub: user.id }, { expiresIn: TOKEN_TTL });
    return { status: "ok", token: jwt, user: ser.me(user) };
  });

  app.get("/config", async () => ({
    telegramBot: cfg.telegram.username || null,
    googleClientId: cfg.googleClientId || null,
    devLogin: cfg.devLogin,
  }));
}
