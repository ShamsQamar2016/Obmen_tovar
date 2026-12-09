import type { FastifyInstance, FastifyRequest } from "fastify";
import type { User } from "@prisma/client";
import { LANGS } from "@obmen/shared";
import { z } from "zod";
import { assertNotBlocked, isAdmin } from "../lib/admin";
import { deviceOf } from "../lib/device";
import type { LoginMethod } from "../telegram/notifier";
import { requireAuth, userId } from "../lib/auth";
import { HttpError } from "../lib/errors";
import { parse } from "../lib/validate";
import { RateLimiter } from "../lib/rate-limit";
import { confirmAppLogin, pollLogin, startLogin } from "../services/auth";
import {
  loginWithPassword,
  normEmail,
  registerWithPassword,
  requestPasswordReset,
  resetPassword,
  sendVerifyEmail,
  verifyEmail,
} from "../services/email-auth";
import { upsertGoogleUser } from "../services/google";
import type { Ctx } from "./context";

const TOKEN_TTL = "60d";

const email = z.string().trim().max(200).email();
const password = z.string().min(8).max(128);
const phone = z
  .string()
  .trim()
  .regex(/^\+?[0-9 ()-]{7,20}$/)
  .nullable()
  .optional()
  .or(z.literal("").transform(() => null));
const resetToken = z.string().min(20).max(100);

const tooMany = () => new HttpError(429, "err.tooManyAttempts", "too_many");

export async function authRoutes(app: FastifyInstance, { db, cfg, ser, googleVerify, mailer, emit, ai }: Ctx) {
  // Пароль танлашга қарши: битта почтага 15 дақиқада 10 та, битта IP'дан 30 та нотўғри уриниш.
  const loginFails = new RateLimiter(10, 15 * 60 * 1000);
  const ipFails = new RateLimiter(30, 15 * 60 * 1000);
  const registers = new RateLimiter(10, 60 * 60 * 1000);
  const forgots = new RateLimiter(10, 60 * 60 * 1000);
  /** Токен беради; админ кирса — унинг Telegram'ига «ҳисобингизга кирилди» хабари боради. */
  const issue = (req: FastifyRequest, user: User, method: LoginMethod) => {
    if (isAdmin(cfg, user)) {
      emit([{ type: "admin_login", user, method, ip: req.ip, device: deviceOf(req.headers["user-agent"]), at: new Date() }]);
    }
    return app.jwt.sign({ sub: user.id }, { expiresIn: TOKEN_TTL });
  };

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
    assertNotBlocked(r.user);
    return { status: "ok", token: issue(req, r.user, "telegram"), user: ser.me(r.user) };
  });

  /**
   * Илова сайт орқали киради (Google ёки почта): илова токен олади, сайтни шу токен билан очади
   * ва /auth/telegram/status орқали тасдиқланишини кутади.
   */
  app.post("/auth/app/start", async () => {
    const { token, expiresAt } = await startLogin(db, "");
    return { token, expiresAt };
  });

  /** Сайтга кирган фойдаланувчи иловадаги кириш сўровини ўз ҳисоби билан тасдиқлайди. */
  app.post("/auth/app/confirm", { preHandler: requireAuth }, async (req) => {
    const { token } = parse(z.object({ token: z.string().min(10).max(64) }), req.body);
    return { status: await confirmAppLogin(db, token, userId(req)) };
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
    assertNotBlocked(user);
    return { status: "ok", token: issue(req, user, "google"), user: ser.me(user), created };
  });

  /** Почта ва пароль билан рўйхатдан ўтиш. */
  app.post("/auth/register", async (req, reply) => {
    if (registers.blocked(req.ip)) throw tooMany();
    const body = parse(
      z.object({ name: z.string().trim().min(2).max(60), email, password, phone, lang: z.enum(LANGS).optional() }),
      req.body,
    );
    registers.hit(req.ip);
    const user = await registerWithPassword(db, {
      name: body.name,
      email: body.email,
      password: body.password,
      phone: body.phone ?? null,
      lang: body.lang ?? "uz",
    });
    // Тасдиқлаш хати кириш учун шарт эмас; юборилмаса ҳам рўйхатдан ўтиш давом этади.
    sendVerifyEmail(db, mailer, cfg.publicWebUrl, user).catch((e) => req.log.error(e, "verify email failed"));
    return reply.code(201).send({ status: "ok", token: issue(req, user, "password"), user: ser.me(user), created: true });
  });

  /** Почта ва пароль билан кириш. */
  app.post("/auth/login", async (req) => {
    const body = parse(z.object({ email, password: z.string().min(1).max(128) }), req.body);
    const key = `${req.ip}|${normEmail(body.email)}`;
    if (loginFails.blocked(key) || ipFails.blocked(req.ip)) throw tooMany();
    try {
      const user = await loginWithPassword(db, body.email, body.password);
      assertNotBlocked(user);
      loginFails.reset(key);
      return { status: "ok", token: issue(req, user, "password"), user: ser.me(user) };
    } catch (e) {
      loginFails.hit(key);
      ipFails.hit(req.ip);
      throw e;
    }
  });

  /** «Паролни унутдим»: ҳисоб бор-йўқлигидан қатъи назар жавоб бир хил. */
  app.post("/auth/password/forgot", async (req) => {
    const body = parse(z.object({ email }), req.body);
    if (forgots.blocked(req.ip)) throw tooMany();
    forgots.hit(req.ip);
    await requestPasswordReset(db, mailer, cfg.publicWebUrl, body.email, (user, link) =>
      emit([{ type: "password_reset", user, link }]),
    ).catch((e) => req.log.error(e, "password reset failed"));
    return { ok: true, mail: mailer.enabled };
  });

  /** Ҳаволадаги токен билан янги пароль қўйиш; муваффақиятли бўлса — дарҳол киради. */
  app.post("/auth/password/reset", async (req) => {
    const body = parse(z.object({ token: resetToken, password }), req.body);
    const user = await resetPassword(db, body.token, body.password);
    if (!user) throw new HttpError(400, "err.linkInvalid", "link_invalid");
    assertNotBlocked(user);
    return { status: "ok", token: issue(req, user, "reset"), user: ser.me(user) };
  });

  /** Почтадаги ҳавола орқали почтани тасдиқлаш. */
  app.post("/auth/email/verify", async (req) => {
    const body = parse(z.object({ token: resetToken }), req.body);
    const user = await verifyEmail(db, body.token);
    if (!user) throw new HttpError(400, "err.linkInvalid", "link_invalid");
    return { ok: true };
  });

  /** Тасдиқлаш хатини қайта юбориш. */
  app.post("/auth/email/resend", { preHandler: requireAuth }, async (req) => {
    if (forgots.blocked(req.ip)) throw tooMany();
    forgots.hit(req.ip);
    const user = await db.user.findUnique({ where: { id: userId(req) } });
    const sent = user ? await sendVerifyEmail(db, mailer, cfg.publicWebUrl, user) : false;
    return { ok: true, sent };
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
    assertNotBlocked(user);
    return { status: "ok", token: issue(req, user, "dev"), user: ser.me(user) };
  });

  app.get("/config", async () => ({
    telegramBot: cfg.telegram.username || null,
    /** Telegram каналимиз (@сиз номи) — «Янгиликлар» бўлими ва «Каналга обуна бўлиш» тугмаси учун. */
    telegramChannel: cfg.telegram.channel?.username ?? null,
    googleClientId: cfg.googleClientId || null,
    devLogin: cfg.devLogin,
    passwordLogin: true,
    mail: mailer.enabled,
    ai: ai !== null,
  }));
}
