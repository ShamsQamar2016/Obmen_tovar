import { randomBytes } from "node:crypto";
import type { User } from "@prisma/client";
import { DEFAULT_LANG } from "@obmen/shared";
import type { Db } from "../lib/db";

export const LOGIN_TTL_MS = 10 * 60 * 1000;

export async function startLogin(db: Db, botUsername: string) {
  const token = randomBytes(16).toString("hex");
  const expiresAt = new Date(Date.now() + LOGIN_TTL_MS);
  await db.loginToken.create({ data: { id: token, expiresAt } });
  // Эскирган токенларни вақти-вақти билан тозалаймиз.
  await db.loginToken.deleteMany({ where: { expiresAt: { lt: new Date(Date.now() - 24 * 3600 * 1000) } } });
  return {
    token,
    botUrl: botUsername ? `https://t.me/${botUsername}?start=login_${token}` : "",
    expiresAt: expiresAt.toISOString(),
  };
}

export interface TelegramProfile {
  id: number;
  first_name: string;
  last_name?: string;
  username?: string;
  language_code?: string;
}

export function displayName(p: TelegramProfile): string {
  return [p.first_name, p.last_name].filter(Boolean).join(" ").trim() || p.username || "User";
}

/** Telegram фойдаланувчисини топади ёки яратади (username/ном янгиланади). */
export async function upsertTelegramUser(db: Db, p: TelegramProfile): Promise<{ user: User; created: boolean }> {
  const existing = await db.user.findUnique({ where: { telegramId: BigInt(p.id) } });
  if (existing) {
    const user = await db.user.update({
      where: { id: existing.id },
      data: { telegramUsername: p.username ?? null },
    });
    return { user, created: false };
  }
  const user = await db.user.create({
    data: {
      telegramId: BigInt(p.id),
      telegramUsername: p.username ?? null,
      name: displayName(p),
      // Янги фойдаланувчи тилини Telegram созламасидан оламиз.
      // Янги фойдаланувчи ҳар доим ўзбекча (кирилл) бошлайди; /lang орқали ўзгартиради.
      lang: DEFAULT_LANG,
    },
  });
  return { user, created: true };
}

export type ConfirmResult = "ok" | "expired" | "not_found" | "used";

/** Бот /start login_<token> олганда чақирилади. */
export async function confirmLogin(db: Db, token: string, userId: string): Promise<ConfirmResult> {
  const t = await db.loginToken.findUnique({ where: { id: token } });
  if (!t) return "not_found";
  if (t.status !== "PENDING") return "used";
  if (t.expiresAt < new Date()) return "expired";
  const r = await db.loginToken.updateMany({
    where: { id: token, status: "PENDING" },
    data: { status: "CONFIRMED", userId },
  });
  return r.count === 1 ? "ok" : "used";
}

/** Сайт/илова шу функция орқали кириш тасдиқланганини сўраб туради. Токен бир марта ишлатилади. */
export async function pollLogin(db: Db, token: string): Promise<{ status: "pending" | "expired" } | { status: "ok"; user: User }> {
  const t = await db.loginToken.findUnique({ where: { id: token } });
  if (!t || t.expiresAt < new Date() || t.status === "USED") return { status: "expired" };
  if (t.status === "PENDING" || !t.userId) return { status: "pending" };
  const r = await db.loginToken.updateMany({ where: { id: token, status: "CONFIRMED" }, data: { status: "USED" } });
  if (r.count !== 1) return { status: "expired" };
  const user = await db.user.findUniqueOrThrow({ where: { id: t.userId } });
  return { status: "ok", user };
}
