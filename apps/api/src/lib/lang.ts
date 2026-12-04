import type { FastifyRequest } from "fastify";
import { langFromAcceptLanguage, type Lang } from "@obmen/shared";

/** Сўров тили: сайт ва илова Accept-Language сарлавҳасида танланган тилни юборади. */
export function reqLang(req: FastifyRequest): Lang {
  return langFromAcceptLanguage(req.headers["accept-language"]);
}
