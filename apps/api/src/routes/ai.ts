import type { FastifyInstance } from "fastify";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { requireAuth, userId } from "../lib/auth";
import { HttpError, badRequest } from "../lib/errors";
import { reqLang } from "../lib/lang";
import { RateLimiter } from "../lib/rate-limit";
import { readPhoto } from "../lib/storage";
import { parse } from "../lib/validate";
import { cleanTerms } from "../services/ai";
import type { Ctx } from "./context";
import { photoList } from "./items";

const MATCHES = 6;

export async function aiRoutes(app: FastifyInstance, { db, cfg, ser, storage, ai }: Ctx) {
  // Ҳар бир сўров пулли: бир кишига кунига 30 та.
  const limiter = new RateLimiter(30, 24 * 60 * 60 * 1000);

  /** Буюм расмидан: эълон матни, тоифа, нимага алмашиш ғоялари ва сайтдаги мос эълонлар. */
  app.post("/ai/describe", { preHandler: requireAuth }, async (req) => {
    if (!ai) throw new HttpError(503, "err.aiOff", "ai_off");
    const { photos } = parse(z.object({ photos: photoList(cfg.publicApiUrl, storage).pipe(z.array(z.string()).min(1)) }), req.body);
    const me = userId(req);
    if (limiter.blocked(me)) throw new HttpError(429, "err.tooManyAttempts", "too_many");

    const images: Buffer[] = [];
    for (const url of photos.slice(0, 3)) {
      const buf = await readPhoto(url, { db, uploadDir: cfg.uploadDir, storage });
      if (buf) images.push(buf);
    }
    if (!images.length) throw badRequest("err.noFile");

    limiter.hit(me);
    let d;
    try {
      d = await ai.describe(images, reqLang(req));
    } catch (e) {
      req.log.error(e, "ai describe failed");
      throw new HttpError(503, "err.aiFailed", "ai_failed");
    }
    if (!d || !d.isItem) throw new HttpError(422, "err.aiNoItem", "ai_no_item");

    // Сайтдаги мос эълонлар: (1) айнан шундай буюмни излаётганлар, (2) сиз алмашиши мумкин бўлган буюмлар.
    const base: Prisma.ItemWhereInput = { status: "ACTIVE", ownerId: { not: me }, owner: { isBlocked: false } };
    const keywords = cleanTerms(d.keywords);
    const swapTerms = cleanTerms(d.swapIdeas.flatMap((s) => s.searchTerms));
    const ci = (v: string) => ({ contains: v, mode: "insensitive" as const });
    const [wantedBy, forYou] = await Promise.all([
      keywords.length
        ? db.item.findMany({
            where: { ...base, OR: keywords.map((k) => ({ wants: ci(k) })) },
            include: { owner: true },
            orderBy: { createdAt: "desc" },
            take: MATCHES,
          })
        : [],
      swapTerms.length
        ? db.item.findMany({
            where: { ...base, OR: swapTerms.map((k) => ({ title: ci(k) })) },
            include: { owner: true },
            orderBy: { createdAt: "desc" },
            take: MATCHES * 2,
          })
        : [],
    ]);
    const seen = new Set(wantedBy.map((i) => i.id));

    return {
      title: d.title.trim().slice(0, 100),
      category: d.category,
      description: d.description.trim().slice(0, 3000),
      wants: d.wants.trim().slice(0, 300),
      swapIdeas: d.swapIdeas.map((s) => s.label.trim()).filter(Boolean).slice(0, 5),
      matches: {
        wantedBy: wantedBy.map((i) => ser.item(i)),
        forYou: forYou.filter((i) => !seen.has(i.id)).slice(0, MATCHES).map((i) => ser.item(i)),
      },
    };
  });
}
