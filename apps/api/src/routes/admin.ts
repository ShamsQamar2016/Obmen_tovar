import type { FastifyInstance } from "fastify";
import type { Prisma } from "@prisma/client";
import { MAX_REPORT_TEXT } from "@obmen/shared";
import { z } from "zod";
import { requireAdmin, findAdmins } from "../lib/admin";
import { requireAuth, userId } from "../lib/auth";
import { HttpError } from "../lib/errors";
import { RateLimiter } from "../lib/rate-limit";
import { parse } from "../lib/validate";
import {
  adminUserView,
  createReport,
  deleteReview,
  removeItem,
  reportInclude,
  restoreItem,
  approveItem,
  setBlocked,
  stats,
} from "../services/moderation";
import type { ReportFull } from "../telegram/notifier";
import type { Ctx } from "./context";

const REASONS = ["SPAM", "PROHIBITED", "FRAUD", "OFFENSIVE", "OTHER"] as const;
const idParam = z.object({ id: z.string().min(1).max(64) });

export async function adminRoutes(app: FastifyInstance, { db, cfg, ser, emit, indexNow }: Ctx) {
  const reports = new RateLimiter(20, 24 * 60 * 60 * 1000);

  /** Шикоят қилиш: эълон, фойдаланувчи ёки шарҳ устидан (биттаси). */
  app.post("/reports", { preHandler: requireAuth }, async (req, reply) => {
    const body = parse(
      z
        .object({
          itemId: z.string().max(64).optional(),
          userId: z.string().max(64).optional(),
          reviewId: z.string().max(64).optional(),
          reason: z.enum(REASONS),
          text: z.string().trim().max(MAX_REPORT_TEXT).nullable().optional(),
        })
        .refine((b) => [b.itemId, b.userId, b.reviewId].filter(Boolean).length === 1),
      req.body,
    );
    const me = userId(req);
    if (reports.blocked(me)) throw new HttpError(429, "err.tooManyAttempts", "too_many");
    reports.hit(me);
    const { report, created } = await createReport(db, me, { ...body, text: body.text || null });
    if (created) {
      const admins = await findAdmins(db, cfg);
      if (admins.length) emit([{ type: "report_new", admins, report }]);
    }
    return reply.code(created ? 201 : 200).send({ ok: true });
  });

  // Қуйидагилар фақат админ учун.
  await app.register(async (a) => {
    a.addHook("preHandler", requireAdmin(db, cfg));
    const adminId = (req: { user: { sub: string } }) => req.user.sub;

    a.get("/admin/stats", async () => stats(db));

    a.get("/admin/reports", async (req) => {
      const q = parse(z.object({ status: z.enum(["OPEN", "RESOLVED"]).default("OPEN") }), req.query);
      const rows = await db.report.findMany({
        where: { status: q.status },
        include: { ...reportInclude, item: { include: { owner: true } } },
        orderBy: { createdAt: q.status === "OPEN" ? "asc" : "desc" },
        take: 100,
      });
      return rows.map((r) => reportView(r));
    });

    a.post("/admin/reports/:id/resolve", async (req) => {
      const { id } = parse(idParam, req.params);
      await db.report.updateMany({ where: { id, status: "OPEN" }, data: { status: "RESOLVED", resolvedAt: new Date() } });
      return { ok: true };
    });

    a.get("/admin/users", async (req) => {
      const q = parse(z.object({ q: z.string().trim().max(100).optional(), blocked: z.enum(["1"]).optional() }), req.query);
      const where: Prisma.UserWhereInput = {};
      if (q.blocked) where.isBlocked = true;
      if (q.q) {
        const s = q.q.replace(/^@/, "");
        where.OR = [
          { name: { contains: s, mode: "insensitive" } },
          { email: { contains: s, mode: "insensitive" } },
          { telegramUsername: { contains: s, mode: "insensitive" } },
          { phone: { contains: s } },
          { id: s },
        ];
      }
      const rows = await db.user.findMany({
        where,
        include: { _count: { select: { items: { where: { status: { in: ["ACTIVE", "RESERVED"] } } } } } },
        orderBy: { createdAt: "desc" },
        take: 50,
      });
      return rows.map(adminUserView);
    });

    a.post("/admin/users/:id/block", async (req) => {
      const { id } = parse(idParam, req.params);
      const { blocked } = parse(z.object({ blocked: z.boolean() }), req.body);
      emit(await setBlocked(db, adminId(req), id, blocked));
      if (blocked) {
        await db.report.updateMany({ where: { targetId: id, status: "OPEN" }, data: { status: "RESOLVED", resolvedAt: new Date() } });
      }
      return { ok: true };
    });

    a.get("/admin/items", async (req) => {
      const q = parse(
        z.object({ q: z.string().trim().max(100).optional(), status: z.enum(["ACTIVE", "REMOVED", "PENDING", "ALL"]).default("ALL") }),
        req.query,
      );
      const where: Prisma.ItemWhereInput =
        q.status === "ALL" ? { status: { not: "DELETED" } } : { status: q.status };
      if (q.q) where.title = { contains: q.q, mode: "insensitive" };
      const rows = await db.item.findMany({ where, include: { owner: true }, orderBy: { createdAt: "desc" }, take: 50 });
      return rows.map((i) => ser.item(i));
    });

    a.post("/admin/items/:id/remove", async (req) => {
      const { id } = parse(idParam, req.params);
      emit(await removeItem(db, adminId(req), id));
      indexNow.item(id);
      return { ok: true };
    });

    a.post("/admin/items/:id/approve", async (req) => {
      const { id } = parse(idParam, req.params);
      emit(await approveItem(db, id));
      indexNow.item(id);
      return { ok: true };
    });

    a.post("/admin/items/:id/restore", async (req) => {
      const { id } = parse(idParam, req.params);
      await restoreItem(db, id);
      indexNow.item(id);
      return { ok: true };
    });

    a.delete("/admin/reviews/:id", async (req, reply) => {
      const { id } = parse(idParam, req.params);
      await deleteReview(db, id);
      reply.code(204);
      return null;
    });
  });

  function reportView(r: ReportFull) {
    return {
      id: r.id,
      reason: r.reason,
      text: r.text,
      status: r.status,
      createdAt: r.createdAt.toISOString(),
      resolvedAt: r.resolvedAt?.toISOString() ?? null,
      reporter: r.reporter ? ser.user(r.reporter) : null,
      target: { ...ser.user(r.target), isBlocked: r.target.isBlocked },
      item: r.item ? { id: r.item.id, title: r.item.title, status: r.item.status, photo: ser.item({ ...r.item, owner: r.target }).photos[0] ?? null } : null,
      review: r.review ? { id: r.review.id, rating: r.review.rating, text: r.review.text } : null,
    };
  }
}
