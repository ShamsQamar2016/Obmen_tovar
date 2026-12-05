import { randomBytes } from "node:crypto";
import type { User } from "@prisma/client";
import { DEFAULT_LANG } from "@obmen/shared";
import type { Db } from "../lib/db";

export const LOGIN_TTL_MS = 10 * 60 * 1000;

/** linkUserId берилса — кириш эмас, шу (кирган) фойдаланувчига Telegram'ни улаш. */
export async function startLogin(db: Db, botUsername: string, linkUserId?: string) {
  const token = randomBytes(16).toString("hex");
  const expiresAt = new Date(Date.now() + LOGIN_TTL_MS);
  await db.loginToken.create({ data: { id: token, expiresAt, linkUserId: linkUserId ?? null } });
  // Эскирган токенларни вақти-вақти билан тозалаймиз.
  await db.loginToken.deleteMany({ where: { expiresAt: { lt: new Date(Date.now() - 24 * 3600 * 1000) } } });
  return {
    token,
    botUrl: botUsername ? `https://t.me/${botUsername}?start=${linkUserId ? "link" : "login"}_${token}` : "",
    expiresAt: expiresAt.toISOString(),
  };
}

/**
 * Ботдан сайтга кириш (/site): дарҳол тасдиқланган, бир марталик, 10 дақиқалик токен.
 * Сайт уни /auth/telegram/status орқали JWT'га алмаштиради.
 */
export async function createSiteLogin(db: Db, userId: string): Promise<string> {
  const token = randomBytes(24).toString("hex");
  await db.loginToken.create({
    data: { id: token, status: "CONFIRMED", userId, expiresAt: new Date(Date.now() + LOGIN_TTL_MS) },
  });
  return token;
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

/** already — шу одам бу ҳавола билан аллақачон кирган (масалан, Telegram ҳаволани иккинчи марта юборди). */
export type ConfirmResult = "ok" | "expired" | "not_found" | "used" | "already";
export type LinkResult = ConfirmResult | "taken";

/**
 * Бот /start link_<token> олганда: Telegram'ни сайтдаги (масалан, Google орқали очилган) ҳисобга улайди.
 * Бу Telegram бошқа ҳисобга аллақачон уланган бўлса — "taken" (ҳисобларни ўзимиз бирлаштирмаймиз).
 */
export async function linkTelegram(db: Db, token: string, p: TelegramProfile): Promise<{ result: LinkResult; user: User | null }> {
  const t = await db.loginToken.findUnique({ where: { id: token } });
  if (!t || !t.linkUserId) return { result: "not_found", user: null };
  if (t.status !== "PENDING") return { result: "used", user: null };
  if (t.expiresAt < new Date()) return { result: "expired", user: null };
  const target = await db.user.findUnique({ where: { id: t.linkUserId } });
  if (!target) return { result: "not_found", user: null };
  const owner = await db.user.findUnique({ where: { telegramId: BigInt(p.id) } });
  if (owner && owner.id !== target.id) return { result: "taken", user: owner };
  const r = await db.loginToken.updateMany({ where: { id: token, status: "PENDING" }, data: { status: "USED", userId: target.id } });
  if (r.count !== 1) return { result: "used", user: null };
  const user = await db.user.update({
    where: { id: target.id },
    data: { telegramId: BigInt(p.id), telegramUsername: p.username ?? null },
  });
  return { result: "ok", user };
}

/** Бот /start login_<token> олганда чақирилади. */
export async function confirmLogin(db: Db, token: string, userId: string): Promise<ConfirmResult> {
  const t = await db.loginToken.findUnique({ where: { id: token } });
  if (!t) return "not_found";
  if (t.status !== "PENDING") return t.userId === userId ? "already" : "used";
  if (t.expiresAt < new Date()) return "expired";
  const r = await db.loginToken.updateMany({
    where: { id: token, status: "PENDING" },
    data: { status: "CONFIRMED", userId },
  });
  return r.count === 1 ? "ok" : "used";
}

/**
 * Илова сайт орқали кириши (Google, почта): илова токен олади ва сайтни очади,
 * сайтга кирган фойдаланувчи «Иловага кириш» ни босиб, шу токенни ўз ҳисоби билан тасдиқлайди.
 * Telegram'ни улаш учун берилган токенлар (linkUserId) бу йўл билан тасдиқланмайди.
 */
export async function confirmAppLogin(db: Db, token: string, userId: string): Promise<ConfirmResult> {
  const t = await db.loginToken.findUnique({ where: { id: token } });
  if (!t || t.linkUserId) return "not_found";
  return confirmLogin(db, token, userId);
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
