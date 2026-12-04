import { createHash, randomBytes } from "node:crypto";
import type { EmailTokenKind, User } from "@prisma/client";
import { DEFAULT_LANG, isLang, translate, type Lang } from "@obmen/shared";
import type { Db } from "../lib/db";
import { HttpError, conflict } from "../lib/errors";
import { escHtml, type Mailer } from "../lib/mail";
import { burnTime, hashPassword, verifyPassword } from "../lib/password";

/*
 * Почта ва пароль билан рўйхатдан ўтиш, кириш, паролни тиклаш ва почтани тасдиқлаш.
 * Ҳаволалардаги токенларнинг ўзи эмас, SHA-256 хеши сақланади (база ўғирланса ҳам ишлатиб бўлмайди).
 */

export const RESET_TTL_MS = 60 * 60 * 1000; // 1 соат
export const VERIFY_TTL_MS = 3 * 24 * 60 * 60 * 1000; // 3 кун
const MAX_RESETS_PER_HOUR = 3;

export const normEmail = (e: string) => e.trim().toLowerCase();
const sha = (t: string) => createHash("sha256").update(t).digest("hex");
const userLang = (u: User): Lang => (isLang(u.lang) ? u.lang : DEFAULT_LANG);

export async function registerWithPassword(
  db: Db,
  input: { name: string; email: string; password: string; phone: string | null; lang: Lang },
): Promise<User> {
  const email = normEmail(input.email);
  const existing = await db.user.findUnique({ where: { email } });
  if (existing) {
    // Google орқали очилган ҳисоб бўлса — Google билан киришни таклиф қиламиз.
    throw existing.googleId && !existing.passwordHash ? conflict("err.emailUseGoogle", "email_google") : conflict("err.emailTaken", "email_taken");
  }
  const passwordHash = await hashPassword(input.password);
  try {
    return await db.user.create({
      data: { name: input.name, email, passwordHash, phone: input.phone, lang: input.lang, emailVerified: false },
    });
  } catch (e) {
    // Бир вақтда икки марта юборилса — уникал индекс тутиб қолади.
    if ((e as { code?: string }).code === "P2002") throw conflict("err.emailTaken", "email_taken");
    throw e;
  }
}

export async function loginWithPassword(db: Db, emailRaw: string, password: string): Promise<User> {
  const user = await db.user.findUnique({ where: { email: normEmail(emailRaw) } });
  if (!user?.passwordHash) {
    await burnTime(password);
    if (user?.googleId) throw new HttpError(401, "err.emailUseGoogle", "email_google");
    throw new HttpError(401, "err.badCredentials", "bad_credentials");
  }
  if (!(await verifyPassword(password, user.passwordHash))) throw new HttpError(401, "err.badCredentials", "bad_credentials");
  return user;
}

async function createToken(db: Db, userId: string, kind: EmailTokenKind, ttlMs: number): Promise<string> {
  const token = randomBytes(24).toString("base64url");
  await db.$transaction([
    // Олдинги ишлатилмаган ҳаволалар бекор бўлади — фақат охиргиси ишлайди.
    db.emailToken.updateMany({ where: { userId, kind, usedAt: null }, data: { usedAt: new Date() } }),
    db.emailToken.create({ data: { id: sha(token), userId, kind, expiresAt: new Date(Date.now() + ttlMs) } }),
    db.emailToken.deleteMany({ where: { expiresAt: { lt: new Date(Date.now() - 7 * 24 * 3600 * 1000) } } }),
  ]);
  return token;
}

/** Бир марталик ҳаволани ишлатади: тўғри бўлса фойдаланувчини, бўлмаса null қайтаради. */
async function useToken(db: Db, token: string, kind: EmailTokenKind): Promise<User | null> {
  const row = await db.emailToken.findUnique({ where: { id: sha(token) }, include: { user: true } });
  if (!row || row.kind !== kind || row.usedAt || row.expiresAt < new Date()) return null;
  // Иккита сўров бир вақтда келса, фақат биттаси ўтади.
  const { count } = await db.emailToken.updateMany({ where: { id: row.id, usedAt: null }, data: { usedAt: new Date() } });
  return count === 1 ? row.user : null;
}

function mail(lang: Lang, kind: "reset" | "verify", name: string, link: string) {
  const subject = translate(lang, kind === "reset" ? "mail.resetSubject" : "mail.verifySubject");
  const body = translate(lang, kind === "reset" ? "mail.resetBody" : "mail.verifyBody", { name, link: "@@LINK@@" });
  return {
    subject,
    text: body.replace("@@LINK@@", link),
    html: `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.5">${escHtml(body)
      .replace(/\n/g, "<br>")
      .replace("@@LINK@@", `<a href="${escHtml(link)}">${escHtml(link)}</a>`)}</div>`,
  };
}

/** Рўйхатдан ўтгандан кейин: почтани тасдиқлаш хати (почта уланган бўлса). */
export async function sendVerifyEmail(db: Db, mailer: Mailer, webUrl: string, user: User): Promise<boolean> {
  if (!mailer.enabled || !user.email || user.emailVerified) return false;
  const token = await createToken(db, user.id, "VERIFY", VERIFY_TTL_MS);
  await mailer.send({ to: user.email, ...mail(userLang(user), "verify", user.name, `${webUrl}/verify-email?token=${token}`) });
  return true;
}

export async function verifyEmail(db: Db, token: string): Promise<User | null> {
  const user = await useToken(db, token, "VERIFY");
  if (!user) return null;
  return db.user.update({ where: { id: user.id }, data: { emailVerified: true } });
}

/**
 * «Паролни унутдим». Ҳисоб бор-йўқлигидан қатъи назар чақирувчи бир хил жавоб беради.
 * Ҳавола Telegram уланган бўлса ботга, почта уланган бўлса почтага боради.
 */
export async function requestPasswordReset(
  db: Db,
  mailer: Mailer,
  webUrl: string,
  emailRaw: string,
  sendTelegram: (user: User, link: string) => void,
): Promise<void> {
  const user = await db.user.findUnique({ where: { email: normEmail(emailRaw) } });
  if (!user || (!user.telegramId && !mailer.enabled)) return;
  const recent = await db.emailToken.count({
    where: { userId: user.id, kind: "RESET", createdAt: { gt: new Date(Date.now() - 60 * 60 * 1000) } },
  });
  if (recent >= MAX_RESETS_PER_HOUR) return;
  const token = await createToken(db, user.id, "RESET", RESET_TTL_MS);
  const link = `${webUrl}/reset-password?token=${token}`;
  if (user.telegramId) sendTelegram(user, link);
  if (mailer.enabled && user.email) await mailer.send({ to: user.email, ...mail(userLang(user), "reset", user.name, link) });
}

export async function resetPassword(db: Db, token: string, password: string): Promise<User | null> {
  const user = await useToken(db, token, "RESET");
  if (!user) return null;
  return db.user.update({ where: { id: user.id }, data: { passwordHash: await hashPassword(password) } });
}
