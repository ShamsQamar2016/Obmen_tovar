import type { FastifyInstance } from "fastify";
import type { SavedSearch } from "@prisma/client";
import { CATEGORY_IDS, REGIONS } from "@obmen/shared";
const SEARCH_KINDS = ["swap", "sale", "rent"] as const;
import { z } from "zod";
import { requireAuth, userId } from "../lib/auth";
import { badRequest, conflict, notFound } from "../lib/errors";
import { parse } from "../lib/validate";
import { MAX_SAVED_SEARCHES } from "../services/alerts";
import type { Ctx } from "./context";

const view = (s: SavedSearch) => ({
  id: s.id,
  q: s.q,
  category: s.category,
  cities: s.cities,
  free: s.free,
  kind: s.free ? "free" : s.kind,
  createdAt: s.createdAt.toISOString(),
});

/** «Хабар бер»: сақланган қидирувлар. Мос янги эълон чиқса, Telegram'да хабар келади. */
export async function searchRoutes(app: FastifyInstance, { db }: Ctx) {
  app.get("/me/searches", { preHandler: requireAuth }, async (req) => {
    const rows = await db.savedSearch.findMany({ where: { userId: userId(req) }, orderBy: { createdAt: "desc" } });
    return rows.map(view);
  });

  app.post("/me/searches", { preHandler: requireAuth }, async (req, reply) => {
    const body = parse(
      z.object({
        q: z.string().trim().max(100).default(""),
        category: z.enum(CATEGORY_IDS).nullable().optional(),
        cities: z.array(z.enum(REGIONS)).max(REGIONS.length).default([]),
        free: z.boolean().default(false),
        /** Фақат шу турдаги эълонлар (текин учун free ишлатилади). */
        kind: z.enum(SEARCH_KINDS).nullable().optional(),
      }),
      req.body,
    );
    const me = userId(req);
    const cities = [...new Set(body.cities)].sort();
    const kind = body.free ? null : (body.kind ?? null);
    const mine = await db.savedSearch.findMany({ where: { userId: me } });
    const same = mine.find(
      (s) => s.q.toLowerCase() === body.q.toLowerCase() && s.category === (body.category ?? null) && s.free === body.free && (s.kind ?? null) === kind && s.cities.join() === cities.join(),
    );
    if (same) throw conflict("err.searchExists", "search_exists");
    if (mine.length >= MAX_SAVED_SEARCHES) throw badRequest("err.tooManySearches", "too_many_searches");
    const s = await db.savedSearch.create({ data: { userId: me, q: body.q, category: body.category ?? null, cities, free: body.free, kind } });
    reply.code(201);
    return view(s);
  });

  app.delete("/me/searches/:id", { preHandler: requireAuth }, async (req) => {
    const { id } = parse(z.object({ id: z.string().max(40) }), req.params);
    const r = await db.savedSearch.deleteMany({ where: { id, userId: userId(req) } });
    if (!r.count) throw notFound("err.notFound");
    return { ok: true };
  });
}
