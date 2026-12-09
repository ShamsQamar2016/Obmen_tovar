import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { requireAdmin } from "../lib/admin";
import { notFound } from "../lib/errors";
import { absUrl } from "../lib/serialize";
import { parse } from "../lib/validate";
import type { Ctx } from "./context";

const listQuery = z.object({
  /** Шу вақтдан олдинги постлар (саҳифалаш учун: олдинги жавобдаги `next`). */
  before: z.string().datetime().optional(),
  limit: z.coerce.number().int().min(1).max(30).default(15),
});

/** Telegram каналимиз постлари: «Янгиликлар» бўлими. */
export async function channelRoutes(app: FastifyInstance, { db, cfg }: Ctx) {
  const ch = cfg.telegram.channel;

  app.get("/channel/posts", async (req) => {
    const q = parse(listQuery, req.query);
    const rows = await db.channelPost.findMany({
      where: { hidden: false, ...(q.before ? { postedAt: { lt: new Date(q.before) } } : {}) },
      orderBy: { postedAt: "desc" },
      take: q.limit + 1,
    });
    const page = rows.slice(0, q.limit);
    return {
      channel: ch?.username ? { username: ch.username, url: `https://t.me/${ch.username}` } : null,
      items: page.map((p) => ({
        id: p.id,
        text: p.text,
        entities: p.entities ?? [],
        photos: p.photos.map((u) => absUrl(cfg.publicApiUrl, u)!),
        media: p.media,
        postedAt: p.postedAt.toISOString(),
        editedAt: p.editedAt?.toISOString() ?? null,
        url: ch?.username ? `https://t.me/${ch.username}/${p.messageId}` : null,
      })),
      next: rows.length > q.limit ? page[page.length - 1].postedAt.toISOString() : null,
    };
  });

  /** Админ: постни «Янгиликлар»дан олиб ташлаш (каналда ўчирилган постлар бу ерга хабар бермайди). */
  app.delete("/channel/posts/:id", { preHandler: requireAdmin(db, cfg) }, async (req, reply) => {
    const { id } = parse(z.object({ id: z.string().min(1).max(40) }), req.params);
    const r = await db.channelPost.updateMany({ where: { id }, data: { hidden: true } });
    if (!r.count) throw notFound();
    return reply.code(204).send();
  });
}
