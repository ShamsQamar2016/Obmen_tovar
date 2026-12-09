import type { FastifyInstance } from "fastify";
import { HttpError } from "../lib/errors";
import { RateLimiter } from "../lib/rate-limit";
import type { Ctx } from "./context";

/**
 * GitHub'даги «APK чиқариш» жараёни релиздан кейин шу манзилни чақиради.
 * Махфий калит керак эмас: версия GitHub'нинг ўзидан олинади ва ҳар бир версия учун хабар бир марта кетади.
 */
export async function appReleaseRoutes(app: FastifyInstance, { appRelease, latestApk, cfg }: Ctx) {
  const limit = new RateLimiter(10, 60 * 60 * 1000);

  app.post("/app-release/notify", async () => {
    if (limit.blocked("all")) throw new HttpError(429, "err.tooManyAttempts", "too_many");
    limit.hit("all");
    return appRelease.notify();
  });

  /**
   * Илова очилганда сўрайди: ўзидаги версия бундан эски бўлса, «Янги версия чиқди — янгилаш» ойнасини кўрсатади.
   * APK ҳаволаси ҳар доим энг охирги релизга олиб боради.
   */
  app.get("/app/latest", async (_req, reply) => {
    reply.header("cache-control", "public, max-age=300");
    return {
      version: await latestApk(),
      apkUrl: `https://github.com/${cfg.githubRepo}/releases/latest/download/obmen-tovar.apk`,
    };
  });
}
