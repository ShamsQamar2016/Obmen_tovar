import type { User } from "@prisma/client";
import type { FastifyReply, FastifyRequest } from "fastify";
import type { Config } from "../config";
import type { Db } from "./db";
import { HttpError, forbidden } from "./errors";
import { requireAuth } from "./auth";

/** Админми: Telegram ID рўйхатда ёки почта рўйхатда ва тасдиқланган (тасдиқланмаган почтани бегона ёзиб қўйиши мумкин). */
export function isAdmin(cfg: Config, u: Pick<User, "telegramId" | "email" | "emailVerified" | "isBlocked">): boolean {
  if (u.isBlocked) return false;
  if (u.telegramId !== null && cfg.admins.telegramIds.includes(u.telegramId)) return true;
  return !!u.email && u.emailVerified && cfg.admins.emails.includes(u.email.toLowerCase());
}

/** Админлар рўйхати (хабар юбориш учун). */
export async function findAdmins(db: Db, cfg: Config): Promise<User[]> {
  const or = [
    ...(cfg.admins.telegramIds.length ? [{ telegramId: { in: cfg.admins.telegramIds } }] : []),
    ...(cfg.admins.emails.length ? [{ email: { in: cfg.admins.emails }, emailVerified: true }] : []),
  ];
  if (!or.length) return [];
  return db.user.findMany({ where: { OR: or, isBlocked: false } });
}

/** Фақат админ учун йўллар: preHandler. */
export function requireAdmin(db: Db, cfg: Config) {
  return async (req: FastifyRequest, reply: FastifyReply) => {
    await requireAuth(req, reply);
    const u = await db.user.findUnique({ where: { id: req.user.sub } });
    if (!u) throw new HttpError(401, "err.unauthorized", "unauthorized");
    if (!isAdmin(cfg, u)) throw forbidden();
  };
}

/** Кириш пайтида: блокланган ҳисобга токен бермаймиз. */
export function assertNotBlocked(u: Pick<User, "isBlocked">) {
  if (u.isBlocked) throw new HttpError(403, "err.userBlocked", "user_blocked");
}
