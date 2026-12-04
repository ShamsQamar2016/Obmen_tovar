import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { HttpError } from "../lib/errors";
import { parse } from "../lib/validate";
import { pollLogin, startLogin } from "../services/auth";
import type { Ctx } from "./context";

const TOKEN_TTL = "60d";

export async function authRoutes(app: FastifyInstance, { db, cfg, ser }: Ctx) {
  app.post("/auth/telegram/start", async () => {
    if (!cfg.telegram.username && !cfg.devLogin) {
      throw new HttpError(503, "Telegram бот созланмаган", "telegram_not_configured");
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

  /** Фақат локал синов учун: Telegram'сиз исм билан кириш. */
  app.post("/auth/dev", async (req) => {
    if (!cfg.devLogin) throw new HttpError(404, "Топилмади", "not_found");
    const { name } = parse(z.object({ name: z.string().trim().min(2).max(60) }), req.body);
    const user =
      (await db.user.findFirst({ where: { name, telegramId: null } })) ??
      (await db.user.create({ data: { name, city: "Тошкент шаҳри" } }));
    const jwt = app.jwt.sign({ sub: user.id }, { expiresIn: TOKEN_TTL });
    return { status: "ok", token: jwt, user: ser.me(user) };
  });

  app.get("/config", async () => ({
    telegramBot: cfg.telegram.username || null,
    devLogin: cfg.devLogin,
  }));
}
