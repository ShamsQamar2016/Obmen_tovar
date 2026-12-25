import type { FastifyInstance } from "fastify";
import { Prisma } from "@prisma/client";
import { CATEGORY_IDS, CONDITIONS, CURRENCIES, isDistrictOf, isFreeOnlyCategory, ITEM_KINDS, ITEM_SORTS, LANGS, MAX_PHOTOS, MAX_PRICE, REGIONS, translate, type TKey } from "@obmen/shared";
import { z } from "zod";
import { optionalAuth, requireAuth, userId } from "../lib/auth";
import { badRequest, conflict, forbidden, notFound } from "../lib/errors";
import { parse } from "../lib/validate";
import { absUrl } from "../lib/serialize";
import { escapeLike, scriptVariants } from "../lib/translit";
import { requestLang } from "../lib/request-lang";
import { rankSimilar } from "../services/similar";
import { textWhere, titleStartsWhere, titleWordWhere } from "../services/search";
import { pickTranslation } from "../services/translator";
import { closeOffersForWithdrawnItem, closeOpenOffersForItems, rejectIncomingOffers } from "../services/offers";
import { kindFields, normalizeKind } from "../services/listing-kind";
import { findAdmins, isAdmin } from "../lib/admin";
import { looksLikeLiveAnimal, looksLikeMedicine } from "../lib/banned";
import { dealsOf } from "../services/deals";
import { looksReligious } from "../lib/religious";
import { requireAgeConfirmed } from "../lib/age";
import { holdForApproval } from "../services/moderation";
import type { Ctx } from "./context";
import type { Storage } from "../lib/storage";

const listQuery = z.object({
  q: z.string().trim().max(100).optional(),
  category: z.enum(CATEGORY_IDS).optional(),
  // Бир ёки бир нечта ҳудуд вергул билан: city=tashkent_city,tashkent
  city: z
    .string()
    .max(400)
    .optional()
    .transform((s) => [...new Set((s ?? "").split(",").map((x) => x.trim()).filter(Boolean))])
    .pipe(z.array(z.enum(REGIONS))),
  /** Туманлар вергул билан: танланган ҳудудда тумани берилса — фақат шу туманлар, берилмаса — бутун ҳудуд. */
  district: z
    .string()
    .max(2000)
    .optional()
    .transform((s) => [...new Set((s ?? "").split(",").map((x) => x.trim()).filter(Boolean))]),
  owner: z.string().optional(),
  /** free=1 — фақат «Текинга бераман» буюмлари (kind=free билан бир хил). */
  free: z.enum(["1"]).optional(),
  /** Эълон тури: swap | sale | rent | free. */
  kind: z.enum(ITEM_KINDS).optional(),
  /** Нарх оралиғи (currency бирлигида; берилмаса — сўм). Фақат нархи кўрсатилган эълонлар чиқади. */
  priceMin: z.coerce.number().int().min(0).max(MAX_PRICE).optional(),
  priceMax: z.coerce.number().int().min(0).max(MAX_PRICE).optional(),
  currency: z.enum(CURRENCIES).optional(),
  condition: z.enum(CONDITIONS).optional(),
  /** new — янгилари олдин (одатий), cheap — арзонлари, expensive — қимматлари олдин. */
  sort: z.enum(ITEM_SORTS).default("new"),
  cursor: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(50).default(24),
});

/** Тез текширув: тақиқланган буюм бўлса, жойлашдан олдин аниқ сабаб билан рад этади. */
function checkBanned(title: string, description: string | null | undefined, category: string) {
  // Уй ҳайвонлари тоифасида жонивор бўлиши табиий (у ерда фақат текинга ҳадя қилинади);
  // мол, парранда ва ёввойи ҳайвонларни AI текшируви ушлайди.
  if (!isFreeOnlyCategory(category) && looksLikeLiveAnimal(title, description)) throw badRequest("err.liveAnimal", "live_animal");
  if (looksLikeMedicine(title, description)) throw badRequest("err.medicine", "medicine");
}

export function photoList(publicApiUrl: string, storage: Storage) {
  // Фақат ўзимиз сақлаган расмларни қабул қиламиз (ўз сервер ёки Cloudinary'даги папкамиз).
  return z
    .array(z.string())
    .max(MAX_PHOTOS)
    .transform((arr) => arr.map((u) => (u.startsWith(publicApiUrl + "/") ? u.slice(publicApiUrl.length) : u)))
    .refine((arr) => arr.every((u) => storage.owns(u)));
}

export async function itemRoutes(app: FastifyInstance, { db, cfg, ser, emit, storage, aiModeration, translator, indexNow }: Ctx) {
  const itemBody = z.object({
    title: z.string().trim().min(3).max(100),
    description: z.string().trim().max(3000).default(""),
    category: z.enum(CATEGORY_IDS),
    city: z.enum(REGIONS),
    district: z.string().trim().max(40).nullable().optional(),
    wants: z.string().trim().max(300).nullable().optional(),
    /** «Текинга бераман» (эски илова; янгиси kind юборади). */
    free: z.boolean().optional(),
    ...kindFields,
    photos: photoList(cfg.publicApiUrl, storage).default([]),
  });
  const itemPatch = itemBody.partial().extend({
    status: z.enum(["ACTIVE", "HIDDEN"]).optional(),
  });

  app.get("/items", async (req) => {
    const q = parse(listQuery, req.query);
    const where: Prisma.ItemWhereInput = { status: "ACTIVE", owner: { isBlocked: false } };
    if (q.category) where.category = q.category;
    if (q.city.length) {
      const byCity = q.city.map((c) => ({ c, ds: q.district.filter((d) => isDistrictOf(c, d)) }));
      if (byCity.some((x) => x.ds.length)) {
        where.AND = [{ OR: byCity.map(({ c, ds }) => (ds.length ? { city: c, district: { in: ds } } : { city: c })) }];
      } else where.city = q.city.length === 1 ? q.city[0] : { in: q.city };
    }
    if (q.owner) where.ownerId = q.owner;
    if (q.free || q.kind === "free") where.free = true;
    else if (q.kind) where.kind = q.kind;
    if (q.condition) where.condition = q.condition;
    if (q.priceMin !== undefined || q.priceMax !== undefined) {
      where.currency = q.currency ?? "UZS";
      where.price = {
        ...(q.priceMin !== undefined ? { gte: BigInt(q.priceMin) } : {}),
        ...(q.priceMax !== undefined ? { lte: BigInt(q.priceMax) } : {}),
      };
    } else if (q.currency) where.currency = q.currency;
    if (q.q) where.OR = textWhere(q.q, requestLang.current());
    const rows = await db.item.findMany({
      where,
      include: { owner: true },
      orderBy:
        q.sort === "new"
          ? [{ createdAt: "desc" }, { id: "desc" }]
          : // Нархи йўқлари («келишилади») охирида.
            [{ price: { sort: q.sort === "cheap" ? "asc" : "desc", nulls: "last" } }, { id: "desc" }],
      take: q.limit + 1,
      ...(q.cursor ? { cursor: { id: q.cursor }, skip: 1 } : {}),
    });
    const hasMore = rows.length > q.limit;
    const page = rows.slice(0, q.limit);
    return { items: page.map((i) => ser.item(i)), nextCursor: hasMore ? page[page.length - 1].id : null };
  });

  /**
   * Қидирувда ёзиш давомида таклифлар: номи шу ҳарфлардан бошланадиган эълонлар (ёки ичидаги сўз шундан бошланади)
   * ва мос тоифалар. Кирилл/лотинда ёзилгани фарқ қилмайди. Ном кўрувчининг тилида қайтади (рўйхатдагидек).
   */
  app.get("/items/suggest", async (req) => {
    const { q, limit } = parse(
      z.object({ q: z.string().trim().min(1).max(60), limit: z.coerce.number().int().min(1).max(12).default(8) }),
      req.query,
    );
    const variants = scriptVariants(q).map(escapeLike);
    const visible: Prisma.ItemWhereInput = { status: "ACTIVE", owner: { isBlocked: false } };
    const pick = { id: true, title: true, description: true, translations: true, srcLang: true, category: true, city: true, photos: true } as const;
    const [starts, words] = await Promise.all([
      db.item.findMany({
        where: { ...visible, OR: titleStartsWhere(q) },
        select: pick,
        orderBy: { createdAt: "desc" },
        take: limit,
      }),
      db.item.findMany({
        where: { ...visible, OR: titleWordWhere(q) },
        select: pick,
        orderBy: { createdAt: "desc" },
        take: limit,
      }),
    ]);
    const lang = requestLang.current();
    const seen = new Set<string>();
    const items = [...starts, ...words]
      .filter((i) => !seen.has(i.id) && seen.add(i.id))
      .slice(0, limit)
      .map((i) => ({ id: i.id, title: pickTranslation(i, lang)?.title ?? i.title, category: i.category, city: i.city, photo: absUrl(cfg.publicApiUrl, i.photos[0] ?? null) }));

    // Тоифа номи (ҳар қандай тилда) ёки ундаги сўз шу ҳарфлардан бошланса.
    const categories = CATEGORY_IDS.filter((c) =>
      LANGS.some((l) => {
        const name = translate(l, `cat.${c}` as TKey).toLowerCase();
        return variants.some((v) => name.startsWith(v) || name.includes(` ${v}`));
      }),
    ).slice(0, 4);
    return { items, categories };
  });

  app.get("/items/:id", { preHandler: optionalAuth }, async (req) => {
    const { id } = parse(z.object({ id: z.string() }), req.params);
    const item = await db.item.findUnique({ where: { id }, include: { owner: true } });
    if (!item || item.status === "DELETED") throw notFound("err.itemNotFound");
    const viewer = req.user?.sub;
    if (item.status === "HIDDEN" || item.status === "REMOVED" || item.status === "PENDING" || item.owner.isBlocked) {
      // Эгаси ўзиникини кўради; админ ҳаммасини (шикоятни кўриб чиқиш учун).
      const me = viewer && viewer !== item.ownerId ? await db.user.findUnique({ where: { id: viewer } }) : null;
      if (item.ownerId !== viewer && !(me && isAdmin(cfg, me))) throw notFound("err.itemNotFound");
    }
    // Сайт сервери саҳифани олдиндан тайёрлаганда (x-no-view) кўришлар санамайди:
    // уни браузердаги ҳақиқий очилиш санайди.
    if (viewer !== item.ownerId && req.headers["x-no-view"] !== "1") {
      // Оддий update эмас: у updatedAt'ни ҳам янгилаб, ҳар кўришда сайт харитасидаги санани ўзгартириб юборарди.
      await db.$executeRaw`UPDATE "Item" SET "views" = "views" + 1 WHERE "id" = ${id}`;
    }
    const [offersCount, tradesCount] = await Promise.all([
      db.offer.count({ where: { targetItemId: id, status: "PENDING" } }),
      db.trade.count({ where: { OR: [{ itemAId: id }, { itemBId: id }] } }),
    ]);
    // Эгасига: келишилган алмашувда ким тасдиқлагани (расм устидаги ёзув учун).
    const deal = viewer === item.ownerId && item.status === "RESERVED" ? ((await dealsOf(db, viewer, [id])).get(id) ?? null) : null;
    return { ...ser.item(item), offersCount, tradesCount, deal };
  });

  /**
   * Ўхшаш эълонлар (эълон саҳифасининг пастида): шу тоифадагилар ва сарлавҳасида умумий сўз борлари,
   * энг мослари биринчи. Ўзиники ва бошқа эгасиники бўлмаганлари кўрсатилмайди.
   */
  app.get("/items/:id/similar", async (req) => {
    const { id } = parse(z.object({ id: z.string().max(40) }), req.params);
    const { limit } = parse(z.object({ limit: z.coerce.number().int().min(1).max(24).default(12) }), req.query);
    const item = await db.item.findUnique({ where: { id } });
    if (!item || item.status === "DELETED") throw notFound("err.itemNotFound");
    const candidates = await db.item.findMany({
      where: { status: "ACTIVE", owner: { isBlocked: false }, id: { not: id }, ownerId: { not: item.ownerId } },
      include: { owner: true },
      orderBy: { createdAt: "desc" },
      take: 500,
    });
    return rankSimilar(item, candidates, limit).map((i) => ser.item(i));
  });

  /** Буюмнинг «саёҳати»: қайси қўллардан ўтгани. */
  app.get("/items/:id/history", async (req) => {
    const { id } = parse(z.object({ id: z.string() }), req.params);
    const trades = await db.trade.findMany({
      where: { OR: [{ itemAId: id }, { itemBId: id }] },
      include: { userA: true, userB: true, itemA: { include: { owner: true } }, itemB: { include: { owner: true } } },
      orderBy: { createdAt: "asc" },
    });
    return trades.map((t) => {
      const asA = t.itemAId === id;
      return {
        tradeId: t.id,
        date: t.createdAt.toISOString(),
        from: ser.user(asA ? t.userA : t.userB),
        to: ser.user(asA ? t.userB : t.userA),
        // Текинга берилган бўлса — null.
        exchangedFor: asA ? ser.item(t.itemB) : t.itemA ? ser.item(t.itemA) : null,
      };
    });
  });

  app.post("/items", { preHandler: requireAuth }, async (req, reply) => {
    const body = parse(itemBody, req.body);
    await requireAgeConfirmed(db, userId(req));
    // Тирик жониворлар ва дорилар тақиқланган (админлар учун ҳам).
    checkBanned(body.title, body.description, body.category);
    if (body.district && !isDistrictOf(body.city, body.district)) throw badRequest("err.validation", "bad_district", { field: "district" });
    // Тури ва нархи: уй ҳайвонлари фақат текинга, сотув/ижарада нарх ёки «келишилади» шарт.
    const { kind, free, price, currency, negotiable, rentPeriod, condition, ...rest } = body;
    const kd = normalizeKind({ kind, free, price, currency, negotiable, rentPeriod, condition, wants: rest.wants }, body.category);
    const item = await db.item.create({
      data: { ...rest, district: rest.district || null, ...kd, ownerId: userId(req) },
      include: { owner: true },
    });
    let out = item;
    if (looksReligious(item.title, item.description, item.wants) && !isAdmin(cfg, item.owner)) {
      // Диний адабиёт: админ тасдиқлагунча фақат эгаси кўради.
      emit(await holdForApproval(db, await findAdmins(db, cfg), item.id, translate("uz", "admin.pendingReligious")));
      out = await db.item.findUniqueOrThrow({ where: { id: item.id }, include: { owner: true } });
    }
    aiModeration.check(item.id);
    translator.queue(item.id);
    if (out.status === "ACTIVE") indexNow.item(item.id);
    reply.code(201);
    return ser.item(out);
  });

  app.patch("/items/:id", { preHandler: requireAuth }, async (req) => {
    const { id } = parse(z.object({ id: z.string() }), req.params);
    const body = parse(itemPatch, req.body);
    const item = await db.item.findUnique({ where: { id } });
    if (!item || item.status === "DELETED") throw notFound("err.itemNotFound");
    if (item.ownerId !== userId(req)) throw forbidden();
    if (item.status === "REMOVED") throw forbidden("err.itemRemoved");
    if (item.status === "RESERVED") {
      throw conflict("err.itemReserved", "item_reserved");
    }

    const { status, ...fields } = body;
    const category = fields.category ?? item.category;
    if (fields.city !== undefined || fields.district !== undefined) {
      // Ҳудуд ўзгарса, эски туман ўчади (янгиси юборилмаган бўлса).
      const city = fields.city ?? item.city;
      const district = fields.district !== undefined ? fields.district : city === item.city ? item.district : null;
      if (district && !isDistrictOf(city, district)) throw badRequest("err.validation", "bad_district", { field: "district" });
      fields.district = district || null;
    }
    if (fields.title !== undefined || fields.description !== undefined || fields.category !== undefined) {
      checkBanned(fields.title ?? item.title, fields.description ?? item.description, category);
    }
    const { kind, free, price, currency, negotiable, rentPeriod, condition, ...plain } = fields;
    const kd = normalizeKind({ kind, free, price, currency, negotiable, rentPeriod, condition, wants: plain.wants }, category, item);
    if (isFreeOnlyCategory(category)) {
      // Уй ҳайвонлари фақат текинга. Аввал алмашувга қўйилган бўлса, алмашув таклифлари ёпилади.
      if (!item.free && item.status !== "PENDING") {
        emit(await db.$transaction((tx) => closeOpenOffersForItems(tx, [id], null, userId(req), "changed")));
      }
    } else if (kd.kind !== item.kind && item.status !== "PENDING") {
      // Тури ўзгарди (масалан, алмашувдан сотувга): аввалги турга келган кутилаётган таклиф ва сўровлар ёпилади.
      emit(await rejectIncomingOffers(db, id, item.kind === "free" ? "notFree" : "changed"));
    }
    if (status && item.status === "PENDING") throw conflict("err.itemPending", "item_pending");
    if (status === "HIDDEN" && item.status === "ACTIVE") {
      const r = await closeOffersForWithdrawnItem(db, userId(req), id, false);
      emit(r.events);
    }
    // Матн ёки расмлар ўзгарган бўлса — AI қайта текширади, аввалги админ тасдиғи ҳам бекор бўлади.
    const changed = (["title", "description", "photos"] as const).some(
      (k) => plain[k] !== undefined && JSON.stringify(plain[k] || null) !== JSON.stringify(item[k] || null),
    ) || (kd.wants || null) !== (item.wants || null);
    // Сарлавҳа ёки тавсиф ўзгарса — эски таржималар ўчади ва фонда қайта таржима қилинади.
    const textChanged = (["title", "description"] as const).some((k) => plain[k] !== undefined && plain[k] !== item[k]);
    let updated = await db.item.update({
      where: { id },
      data: {
        ...plain,
        ...kd,
        ...(status ? { status } : {}),
        ...(changed ? { approvedAt: null } : {}),
        ...(textChanged ? { translations: Prisma.DbNull, srcLang: null, trFails: 0 } : {}),
      },
      include: { owner: true },
    });
    if (changed && looksReligious(updated.title, updated.description, updated.wants) && !isAdmin(cfg, updated.owner)) {
      emit(await holdForApproval(db, await findAdmins(db, cfg), id, translate("uz", "admin.pendingReligious")));
      updated = await db.item.findUniqueOrThrow({ where: { id }, include: { owner: true } });
    }
    if (changed) aiModeration.check(id);
    if (textChanged || (status === "ACTIVE" && !updated.translations)) translator.queue(id);
    if (changed || status) indexNow.item(id);
    return ser.item(updated);
  });

  app.delete("/items/:id", { preHandler: requireAuth }, async (req, reply) => {
    const { id } = parse(z.object({ id: z.string() }), req.params);
    const r = await closeOffersForWithdrawnItem(db, userId(req), id, true);
    emit(r.events);
    indexNow.item(id);
    reply.code(204);
    return null;
  });

  /** Қидирув тизимлари учун (sitemap.xml): фаол эълонлар, эълони бор «тоифа + вилоят» жуфтлари ва текин буюми бор вилоятлар. */
  app.get("/sitemap", async () => {
    const where: Prisma.ItemWhereInput = { status: "ACTIVE", owner: { isBlocked: false } };
    const [items, groups, freeGroups, kindGroups] = await Promise.all([
      db.item.findMany({ where, select: { id: true, updatedAt: true }, orderBy: { updatedAt: "desc" }, take: 45000 }),
      db.item.groupBy({ by: ["category", "city"], where, _count: { _all: true }, _max: { updatedAt: true } }),
      db.item.groupBy({ by: ["city"], where: { ...where, free: true }, _count: { _all: true }, _max: { updatedAt: true } }),
      db.item.groupBy({ by: ["kind"], where: { ...where, kind: { in: ["sale", "rent"] } }, _count: { _all: true }, _max: { updatedAt: true } }),
    ]);
    return {
      items: items.map((i) => ({ id: i.id, updatedAt: i.updatedAt.toISOString() })),
      groups: groups.map((g) => ({ category: g.category, city: g.city, count: g._count._all, updatedAt: g._max.updatedAt?.toISOString() ?? null })),
      free: freeGroups.map((g) => ({ city: g.city, count: g._count._all, updatedAt: g._max.updatedAt?.toISOString() ?? null })),
      /** Сотув ва ижара бўлимлари (/sale, /rent). */
      kinds: kindGroups.map((g) => ({ kind: g.kind, count: g._count._all, updatedAt: g._max.updatedAt?.toISOString() ?? null })),
    };
  });

  /** Юракча: эълонни сараланганларга қўшиш. Қайта босилса ҳам хато бермайди. */
  app.put("/items/:id/favorite", { preHandler: requireAuth }, async (req) => {
    const { id } = parse(z.object({ id: z.string() }), req.params);
    const me = userId(req);
    const item = await db.item.findUnique({ where: { id }, include: { owner: true } });
    if (!item || item.status !== "ACTIVE" || item.owner.isBlocked) throw notFound("err.itemNotFound");
    await db.favorite.upsert({
      where: { userId_itemId: { userId: me, itemId: id } },
      create: { userId: me, itemId: id },
      update: {},
    });
    return { favorite: true };
  });

  app.delete("/items/:id/favorite", { preHandler: requireAuth }, async (req) => {
    const { id } = parse(z.object({ id: z.string() }), req.params);
    await db.favorite.deleteMany({ where: { userId: userId(req), itemId: id } });
    return { favorite: false };
  });
}
