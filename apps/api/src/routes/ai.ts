import type { FastifyInstance } from "fastify";
import type { Prisma } from "@prisma/client";
import { isFreeOnlyCategory, REGIONS } from "@obmen/shared";
import { z } from "zod";
import { requireAuth, userId } from "../lib/auth";
import { HttpError, badRequest, notFound } from "../lib/errors";
import { reqLang } from "../lib/lang";
import { RateLimiter } from "../lib/rate-limit";
import { readPhoto } from "../lib/storage";
import { parse } from "../lib/validate";
import { escapeLike, fixMixedScript, normalizeUzScript, scriptVariants } from "../lib/translit";
import { cleanTerms } from "../services/ai";
import type { Ctx } from "./context";
import { photoList } from "./items";

const MATCHES = 6;
/** AI'га юбориладиган номзод эълонлар сони (кўпи билан). */
const SWAP_POOL = 80;
const SWAP_TTL = 10 * 60 * 1000;

/** AI матнини тозалаш: аралаш ҳарфли сўзлар ва бошқа ёзувда «адашиб» қолган сўзлар. */
const tidy = (text: string, lang: string) => normalizeUzScript(fixMixedScript(text.trim()), lang);

/** Матндаги сўзлардан қидирув ўзаклари: 4+ ҳарфли сўзнинг дастлабки 6 ҳарфи, кирилл/лотин вариантлари билан. */
function stems(text: string, max = 8): string[] {
  const words = text.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length >= 4);
  const out = new Set<string>();
  for (const w of words.slice(0, max)) for (const v of scriptVariants(w.slice(0, 6))) out.add(escapeLike(v));
  return [...out];
}

export async function aiRoutes(app: FastifyInstance, { db, cfg, ser, storage, ai }: Ctx) {
  // Ҳар бир сўров пулли: бир кишига кунига 30 та.
  const limiter = new RateLimiter(30, 24 * 60 * 60 * 1000);
  // «Алмаштириш» саҳифаси қайта очилса, 10 дақиқа ичида AI'дан қайта сўралмайди.
  const swapCache = new Map<string, { at: number; value: unknown }>();

  /**
   * «Алмаштириш»: эгасининг буюмига сайтдаги эълонлардан мос вариантлар. AI фақат таклиф қилади —
   * таклифни одамнинг ўзи танлаб юборади.
   */
  app.post("/ai/swap", { preHandler: requireAuth }, async (req) => {
    if (!ai) throw new HttpError(503, "err.aiOff", "ai_off");
    const body = parse(
      z.object({ itemId: z.string().max(40), cities: z.array(z.enum(REGIONS)).max(REGIONS.length).default([]) }),
      req.body,
    );
    const me = userId(req);
    const item = await db.item.findUnique({ where: { id: body.itemId } });
    if (!item || item.ownerId !== me || !["ACTIVE", "HIDDEN"].includes(item.status)) throw notFound("err.itemNotFound");
    if (isFreeOnlyCategory(item.category)) throw badRequest("err.petNotTradable", "pet_not_tradable");

    const lang = reqLang(req);
    const key = `${item.id}|${item.updatedAt.getTime()}|${[...body.cities].sort().join(",")}|${lang}`;
    const cached = swapCache.get(key);
    if (cached && Date.now() - cached.at < SWAP_TTL) return cached.value;
    if (limiter.blocked(me)) throw new HttpError(429, "err.tooManyAttempts", "too_many");

    // Бу буюм билан аллақачон таклиф юборилган эълонлар қайта таклиф қилинмайди.
    const offered = await db.offer.findMany({
      where: { offeredItemId: item.id, status: { in: ["PENDING", "ACCEPTED"] } },
      select: { targetItemId: true },
    });
    const base: Prisma.ItemWhereInput = {
      status: "ACTIVE",
      // Текин, сотиладиган ва ижарага бериладиган буюмлар алмашувга эмас: уларга буюм таклиф қилинмайди.
      kind: "swap",
      ownerId: { not: me },
      owner: { isBlocked: false },
      id: { notIn: offered.map((o) => o.targetItemId) },
      ...(body.cities.length ? { city: { in: body.cities } } : {}),
    };
    const ci = (v: string) => ({ contains: v, mode: "insensitive" as const });
    const mine = stems(item.title);
    const wanted = stems(item.wants ?? "");
    // Номзодлар: (1) шу буюмни излаётганлар, (2) эгаси излаётган буюмлар, (3) энг янги эълонлар.
    const [wantedBy, matchWants, recent] = await Promise.all([
      mine.length ? db.item.findMany({ where: { ...base, OR: mine.map((k) => ({ wants: ci(k) })) }, include: { owner: true }, orderBy: { createdAt: "desc" }, take: 25 }) : [],
      wanted.length ? db.item.findMany({ where: { ...base, OR: wanted.map((k) => ({ title: ci(k) })) }, include: { owner: true }, orderBy: { createdAt: "desc" }, take: 25 }) : [],
      db.item.findMany({ where: base, include: { owner: true }, orderBy: { createdAt: "desc" }, take: SWAP_POOL }),
    ]);
    const pool = [...new Map([...wantedBy, ...matchWants, ...recent].map((i) => [i.id, i])).values()].slice(0, SWAP_POOL);

    limiter.hit(me);
    let res;
    try {
      res = await ai.suggestSwaps({ item, candidates: pool, lang });
    } catch (e) {
      req.log.error(e, "ai swap failed");
      throw new HttpError(503, "err.aiFailed", "ai_failed");
    }
    const used = new Set<number>();
    const picks = (res?.picks ?? [])
      .filter((p) => p.n >= 1 && p.n <= pool.length && !used.has(p.n) && used.add(p.n))
      .slice(0, 8)
      .map((p) => ({ item: ser.item(pool[p.n - 1]), reason: tidy(p.reason, lang).slice(0, 300) }));
    const value = {
      picks,
      ideas: (res?.ideas ?? []).map((i) => tidy(i.label, lang)).filter(Boolean).slice(0, 5),
    };
    swapCache.set(key, { at: Date.now(), value });
    if (swapCache.size > 500) swapCache.delete(swapCache.keys().next().value!);
    return value;
  });

  /** Буюм расмидан: эълон матни, тоифа, нимага алмашиш ғоялари ва сайтдаги мос эълонлар. */
  app.post("/ai/describe", { preHandler: requireAuth }, async (req) => {
    if (!ai) throw new HttpError(503, "err.aiOff", "ai_off");
    const { photos } = parse(z.object({ photos: photoList(cfg.publicApiUrl, storage).pipe(z.array(z.string()).min(1)) }), req.body);
    const me = userId(req);
    const lang = reqLang(req);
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
      d = await ai.describe(images, lang);
    } catch (e) {
      req.log.error(e, "ai describe failed");
      throw new HttpError(503, "err.aiFailed", "ai_failed");
    }
    if (d?.medicine) throw new HttpError(422, "err.medicine", "medicine");
    // Уй ҳайвони: «Уй ҳайвонлари» тоифасида, фақат текинга. Мол, парранда ва ёввойи ҳайвонлар тақиқланган.
    if (d?.liveAnimal) {
      if (!d.pet) throw new HttpError(422, "err.liveAnimal", "live_animal");
      return {
        title: tidy(d.title, lang).slice(0, 100),
        category: "pets",
        description: tidy(d.description, lang).slice(0, 3000),
        wants: "",
        swapIdeas: [],
        matches: { wantedBy: [], forYou: [] },
      };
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
      title: tidy(d.title, lang).slice(0, 100),
      // «Уй ҳайвонлари» фақат тирик жонивор учун: қафас, озуқа ва жиҳозлар бошқа тоифага.
      category: isFreeOnlyCategory(d.category) ? "other" : d.category,
      description: tidy(d.description, lang).slice(0, 3000),
      wants: tidy(d.wants, lang).slice(0, 300),
      swapIdeas: d.swapIdeas.map((s) => tidy(s.label, lang)).filter(Boolean).slice(0, 5),
      matches: {
        wantedBy: wantedBy.map((i) => ser.item(i)),
        forYou: forYou.filter((i) => !seen.has(i.id)).slice(0, MATCHES).map((i) => ser.item(i)),
      },
    };
  });
}
