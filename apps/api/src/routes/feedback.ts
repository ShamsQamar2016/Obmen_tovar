import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { findAdmins, requireAdmin } from "../lib/admin";
import { optionalAuth } from "../lib/auth";
import { badRequest, HttpError, notFound } from "../lib/errors";
import { reqLang } from "../lib/lang";
import { RateLimiter } from "../lib/rate-limit";
import { parse } from "../lib/validate";
import { feedbackView, replyToFeedback } from "../services/feedback";
import type { Ctx } from "./context";

const KINDS = ["QUESTION", "PROBLEM", "IDEA"] as const;

/** Админга мурожаат: савол, муаммо ёки таклиф. Кирмаган одам ҳам ёза олади (алоқа манзили билан). */
export async function feedbackRoutes(app: FastifyInstance, { db, cfg, emit, mailer }: Ctx) {
  // Спамдан: бир одам (ёки IP) соатига 5 та.
  const limit = new RateLimiter(5, 60 * 60 * 1000);

  app.post("/feedback", { preHandler: optionalAuth }, async (req, reply) => {
    const body = parse(
      z.object({
        kind: z.enum(KINDS),
        text: z.string().trim().min(5).max(3000),
        contact: z.string().trim().max(120).optional().nullable(),
      }),
      req.body,
    );
    const me = req.user?.sub ? await db.user.findUnique({ where: { id: req.user.sub } }) : null;
    const contact = body.contact || null;
    if (!me && !contact) throw badRequest("err.contactRequired", "contact_required");
    const key = me ? `u:${me.id}` : `ip:${req.ip}`;
    if (limit.blocked(key)) throw new HttpError(429, "err.tooManyAttempts", "too_many");
    limit.hit(key);

    const feedback = await db.feedback.create({
      data: { userId: me?.id ?? null, kind: body.kind, text: body.text, contact, lang: me?.lang ?? reqLang(req) },
      include: { user: true },
    });
    const admins = await findAdmins(db, cfg);
    if (admins.length) emit([{ type: "feedback_new", admins, feedback }]);
    return reply.code(201).send({ ok: true });
  });

  await app.register(async (a) => {
    a.addHook("preHandler", requireAdmin(db, cfg));
    const idParam = z.object({ id: z.string().min(1).max(64) });

    a.get("/admin/feedback", async (req) => {
      const q = parse(z.object({ status: z.enum(["OPEN", "RESOLVED"]).default("OPEN") }), req.query);
      const rows = await db.feedback.findMany({
        where: { status: q.status },
        include: { user: true },
        orderBy: { createdAt: q.status === "OPEN" ? "asc" : "desc" },
        take: 100,
      });
      return rows.map(feedbackView);
    });

    a.post("/admin/feedback/:id/resolve", async (req) => {
      const { id } = parse(idParam, req.params);
      const r = await db.feedback.updateMany({ where: { id }, data: { status: "RESOLVED" } });
      if (!r.count) throw notFound("err.notFound");
      return { ok: true };
    });

    a.post("/admin/feedback/:id/reply", async (req) => {
      const { id } = parse(idParam, req.params);
      const { text } = parse(z.object({ text: z.string().trim().min(1).max(3000) }), req.body);
      const r = await replyToFeedback(db, mailer, emit, id, text);
      if (!r) throw notFound("err.notFound");
      return { delivered: r.delivered, feedback: feedbackView(r.feedback) };
    });
  });
}
