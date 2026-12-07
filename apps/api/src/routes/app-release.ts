import type { FastifyInstance } from "fastify";
import { HttpError } from "../lib/errors";
import { RateLimiter } from "../lib/rate-limit";
import type { Ctx } from "./context";

/**
 * GitHub'даги «APK чиқариш» жараёни релиздан кейин шу манзилни чақиради.
 * Махфий калит керак эмас: версия GitHub'нинг ўзидан олинади ва ҳар бир версия учун хабар бир марта кетади.
 */
export async function appReleaseRoutes(app: FastifyInstance, { appRelease }: Ctx) {
  const limit = new RateLimiter(10, 60 * 60 * 1000);

  app.post("/app-release/notify", async () => {
    if (limit.blocked("all")) throw new HttpError(429, "err.tooManyAttempts", "too_many");
    limit.hit("all");
    return appRelease.notify();
  });
}
