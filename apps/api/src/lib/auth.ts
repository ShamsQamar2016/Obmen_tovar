import type { FastifyReply, FastifyRequest } from "fastify";
import { HttpError } from "./errors";

declare module "@fastify/jwt" {
  interface FastifyJWT {
    payload: { sub: string };
    user: { sub: string };
  }
}

/**
 * Блокланган фойдаланувчилар. Сервер ишга тушганда базадан юкланади ва админ блоклаганда янгиланади,
 * шунда ҳар сўровда базага мурожаат қилмаймиз (API битта нусхада ишлайди).
 */
export const blockedUsers = new Set<string>();

/** Ҳимояланган йўллар учун preHandler: JWT бўлмаса 401, ҳисоб блокланган бўлса 403 қайтаради. */
export async function requireAuth(req: FastifyRequest, _reply: FastifyReply) {
  try {
    await req.jwtVerify();
  } catch {
    throw new HttpError(401, "err.unauthorized", "unauthorized");
  }
  if (blockedUsers.has(req.user.sub)) throw new HttpError(403, "err.userBlocked", "user_blocked");
}

/** Ихтиёрий авторизация: токен бўлса фойдаланувчини аниқлайди, бўлмаса индамайди. */
export async function optionalAuth(req: FastifyRequest) {
  if (!req.headers.authorization) return;
  try {
    await req.jwtVerify();
    if (blockedUsers.has(req.user.sub)) (req as { user?: unknown }).user = undefined;
  } catch {
    /* меҳмон сифатида давом этади */
  }
}

export function userId(req: FastifyRequest): string {
  return req.user.sub;
}
