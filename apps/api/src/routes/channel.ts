import type { ChannelPost } from "@obmen/shared";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { requireAdmin } from "../lib/admin";
import { notFound } from "../lib/errors";
import { reqLang } from "../lib/lang";
import { absUrl } from "../lib/serialize";
import { parse } from "../lib/validate";
import { newsText } from "../services/channel";
import { pickTranslation } from "../services/translator";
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
    const lang = reqLang(req);
    const before = q.before ? { lt: new Date(q.before) } : undefined;
    const link = (messageId: number | null) => (ch?.username && messageId ? `https://t.me/${ch.username}/${messageId}` : null);
    const [posts, items] = await Promise.all([
      db.channelPost.findMany({
        where: { hidden: false, ...(before ? { postedAt: before } : {}) },
        orderBy: { postedAt: "desc" },
        take: q.limit + 1,
      }),
      // Каналга ботнинг ўзи чиқарган эълонлар: Telegram бот ёзган постни унинг ўзига қайтариб юбормайди,
      // шунинг учун улар channelPost'да йўқ. Каналда турганлари шу ерда ҳам кўринади.
      ch
        ? db.item.findMany({
            where: { channelState: 1, status: { in: ["ACTIVE", "RESERVED"] }, owner: { isBlocked: false }, ...(before ? { createdAt: before } : {}) },
            orderBy: { createdAt: "desc" },
            take: q.limit + 1,
          })
        : [],
    ]);
    const all: ChannelPost[] = [
      ...posts.map((p) => ({
        id: p.id,
        text: p.text,
        entities: (p.entities ?? []) as unknown as ChannelPost["entities"],
        photos: p.photos.map((u) => absUrl(cfg.publicApiUrl, u)!),
        media: p.media,
        postedAt: p.postedAt.toISOString(),
        editedAt: p.editedAt?.toISOString() ?? null,
        url: link(p.messageId),
      })),
      ...items.map((i) => ({
        id: `item-${i.id}`,
        ...newsText({ ...i, ...pickTranslation(i, lang) }, lang, cfg.publicWebUrl),
        photos: i.photos.slice(0, 1).map((u) => absUrl(cfg.publicApiUrl, u)!),
        media: null,
        postedAt: i.createdAt.toISOString(),
        editedAt: null,
        url: link(i.channelMsgId),
      })),
    ].sort((a, b) => (a.postedAt < b.postedAt ? 1 : -1));
    const page = all.slice(0, q.limit);
    return {
      channel: ch?.username ? { username: ch.username, url: `https://t.me/${ch.username}` } : null,
      items: page,
      next: all.length > q.limit ? page[page.length - 1].postedAt : null,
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
