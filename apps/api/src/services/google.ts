import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from "jose";
import type { User } from "@prisma/client";
import { DEFAULT_LANG } from "@obmen/shared";
import type { Db } from "../lib/db";

/** Google ID token'идан бизга керакли маълумотлар. */
export interface GoogleProfile {
  sub: string;
  email: string | null;
  name: string | null;
  picture: string | null;
}

export type GoogleVerifier = (credential: string) => Promise<GoogleProfile>;

const GOOGLE_ISSUERS = ["https://accounts.google.com", "accounts.google.com"];

/**
 * Сайтдаги «Google орқали давом этиш» тугмаси берган ID token'ни текширади:
 * Google имзоси, бизнинг Client ID учун берилгани ва муддати ўтмагани.
 * keys — тестлар учун; одатда Google'нинг очиқ калитлари ишлатилади.
 */
export function googleVerifier(clientId: string, keys?: JWTVerifyGetKey): GoogleVerifier {
  const jwks = keys ?? createRemoteJWKSet(new URL("https://www.googleapis.com/oauth2/v3/certs"));
  return async (credential) => {
    const { payload } = await jwtVerify(credential, jwks, { issuer: GOOGLE_ISSUERS, audience: clientId });
    if (typeof payload.sub !== "string" || !payload.sub) throw new Error("no sub");
    const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);
    return {
      sub: payload.sub,
      // Почтани фақат Google тасдиқлаган бўлса сақлаймиз.
      email: payload.email_verified === true ? str(payload.email) : null,
      name: str(payload.name) ?? str(payload.given_name),
      picture: str(payload.picture),
    };
  };
}

/**
 * Google фойдаланувчисини топади ёки яратади. Ҳисоб Google ID (sub) бўйича боғланади.
 * Шу почта билан (почта+пароль орқали) очилган ҳисоб бўлса — Google ўшанга уланади.
 */
export async function upsertGoogleUser(db: Db, p: GoogleProfile): Promise<{ user: User; created: boolean }> {
  const email = p.email ? p.email.trim().toLowerCase() : null;
  const existing = await db.user.findUnique({ where: { googleId: p.sub } });
  if (existing) {
    if (!email || email === existing.email) return { user: existing, created: false };
    // Google'даги почта ўзгарган: бошқа ҳисобда band бўлмаса янгилаймиз.
    const taken = await db.user.findUnique({ where: { email } });
    const user = taken ? existing : await db.user.update({ where: { id: existing.id }, data: { email, emailVerified: true } });
    return { user, created: false };
  }

  const sameEmail = email ? await db.user.findUnique({ where: { email } }) : null;
  if (sameEmail && !sameEmail.googleId) {
    // Почтанинг ҳақиқий эгаси Google орқали келди. Агар ҳисоб почтаси тасдиқланмаган бўлса,
    // паролни бошқа одам қўйган бўлиши мумкин — уни ўчирамиз (кейин «Паролни унутдим» орқали қайта қўйса бўлади).
    const user = await db.user.update({
      where: { id: sameEmail.id },
      data: { googleId: p.sub, emailVerified: true, ...(sameEmail.emailVerified ? {} : { passwordHash: null }) },
    });
    return { user, created: false };
  }

  const fallback = email ? email.split("@")[0] : "User";
  const user = await db.user.create({
    data: {
      googleId: p.sub,
      // Почта бошқа Google ҳисобида band бўлса (жуда кам), почтасиз очамиз.
      email: sameEmail ? null : email,
      emailVerified: !!email && !sameEmail,
      name: (p.name ?? fallback).slice(0, 60),
      avatarUrl: p.picture && /^https:\/\//.test(p.picture) ? p.picture : null,
      lang: DEFAULT_LANG,
    },
  });
  return { user, created: true };
}
