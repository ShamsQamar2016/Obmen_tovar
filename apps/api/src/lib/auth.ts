import type { FastifyReply, FastifyRequest } from "fastify";
import { HttpError } from "./errors";

declare module "@fastify/jwt" {
  interface FastifyJWT {
    payload: { sub: string };
    user: { sub: string };
  }
}

/** Ҳимояланган йўллар учун preHandler: JWT бўлмаса 401 қайтаради. */
export async function requireAuth(req: FastifyRequest, _reply: FastifyReply) {
  try {
    await req.jwtVerify();
  } catch {
    throw new HttpError(401, "Аввал тизимга киринг", "unauthorized");
  }
}

/** Ихтиёрий авторизация: токен бўлса фойдаланувчини аниқлайди, бўлмаса индамайди. */
export async function optionalAuth(req: FastifyRequest) {
  if (!req.headers.authorization) return;
  try {
    await req.jwtVerify();
  } catch {
    /* меҳмон сифатида давом этади */
  }
}

export function userId(req: FastifyRequest): string {
  return req.user.sub;
}
