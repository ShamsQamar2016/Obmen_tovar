import type { Item, SavedSearch, User } from "@prisma/client";
import { isLang, type Lang } from "@obmen/shared";
import type { Db } from "../lib/db";
import { scriptVariants } from "../lib/translit";
import type { NotifyEvent } from "../telegram/notifier";
import { textMatches } from "./search";

/** Бир одам сақлаши мумкин бўлган қидирувлар сони. */
export const MAX_SAVED_SEARCHES = 20;
/** Бир қидирув бўйича 24 соатда юбориладиган хабарлар (кўп эълон чиқса — безовта қилмаймиз). */
const PER_SEARCH_DAILY = 5;
const DAY_MS = 24 * 3600_000;
/** AI текшируви тугаши учун: эълон жойлангандан кейин шунча кутамиз. */
const DELAY_MS = 5 * 60_000;
/** Узоқ навбатда қолганлари (админ тасдиғини кутганлар) ҳақида энди хабар бермаймиз. */
const MAX_AGE_MS = 3 * DAY_MS;
const PER_SWEEP = 20;

type Filters = Pick<SavedSearch, "q" | "category" | "cities" | "free"> & { kind?: string | null };
type ItemText = Pick<Item, "title" | "description" | "wants" | "category" | "city" | "free"> & { kind?: string; translations?: unknown };

/** Сайтдаги қидирув билан бир хил қоида (services/search.ts): сўз номида, таржимасида, тавсифида ёки «нимага алмашади»да бор. */
export function matchesSearch(s: Filters, it: ItemText, lang: Lang | null = null): boolean {
  if (s.category && s.category !== it.category) return false;
  if (s.cities.length && !s.cities.includes(it.city)) return false;
  if (s.free && !it.free) return false;
  if (s.kind && s.kind !== (it.kind ?? (it.free ? "free" : "swap"))) return false;
  const q = s.q.trim();
  return !q || textMatches(q, it, lang);
}

/** «Нимага алмашаман» бўйича бир эълон эгасига 24 соатда юбориладиган хабарлар. */
const PER_WANTS_DAILY = 3;

/** Номдан маъно бермайдиган сўзлар (ҳолат, ранг, сотиш ҳақида) — улар бўйича мослик қидирмаймиз. */
const STOP = new Set([
  "янги", "эски", "яхши", "ҳолати", "ҳолатда", "аъло", "бепул", "текин", "текинга", "сотилади", "сотаман", "алмашаман",
  "алмашиш", "алмашув", "учун", "билан", "катта", "кичик", "жуда", "оригинал", "комплект",
  "yangi", "eski", "yaxshi", "holati", "holatda", "bepul", "tekin", "tekinga", "sotiladi", "almashaman", "almashish", "uchun", "bilan",
  "новый", "новая", "новое", "новые", "старый", "хороший", "хорошее", "состояние", "состоянии", "отличное", "отличном",
  "продаю", "продам", "меняю", "обмен", "отдам", "отдаю", "даром", "бесплатно", "срочно", "оригинал", "комплект",
  "чёрный", "черный", "белый", "красный", "синий", "серый", "розовый", "зелёный", "зеленый", "детский", "детская", "детские",
  "with", "used", "good", "size", "free", "black", "white", "kids",
]);

/** Эълон номидаги маъноли сўзлар илдизи (кирилл ва лотинда): «Велосипед Stels» → велоси, velosi, stels, стелс. */
export function titleStems(titles: string[]): string[] {
  const out = new Set<string>();
  for (const title of titles) {
    for (const raw of title.toLowerCase().match(/[\p{L}ʻ'‘]+/gu) ?? []) {
      const w = raw.replace(/[ʻ'‘]/g, "'");
      if ([...w.replace(/'/g, "")].length < 4 || STOP.has(w)) continue;
      // Қўшимчалар фарқ қилмасин: «китоблар» ва «китоб», «велосипеди» ва «велосипедга», «коляска» ва «коляску».
      const ch = [...w];
      const stem = ch.length >= 6 ? ch.slice(0, Math.max(5, ch.length - 3)).join("") : w;
      for (const v of scriptVariants(stem)) if ([...v].length >= 4) out.add(v);
    }
  }
  return [...out];
}

/** Эълоннинг асл номи ва AI таржималари (бошқа тилда ёзилган «нимага алмашаман» билан ҳам солиштириш учун). */
function allTitles(it: Pick<Item, "title" | "translations">): string[] {
  const tr = (it.translations ?? {}) as Record<string, { title?: string } | undefined>;
  return [it.title, ...Object.values(tr).map((v) => v?.title ?? "")].filter(Boolean);
}

/**
 * «Хабар бер»: янги эълонларни сақланган қидирувлар ва бошқаларнинг «нимага алмашаман» майдони билан
 * солиштиради ва мос келганларга Telegram'да хабар беради.
 * Фонда ҳар 2 дақиқада ишлайди.
 */
export class SearchAlerts {
  constructor(private deps: { db: Db; now?: () => Date }) {}

  async sweep(): Promise<NotifyEvent[]> {
    const { db } = this.deps;
    const now = (this.deps.now ?? (() => new Date()))().getTime();
    await db.item.updateMany({ where: { alertState: 0, createdAt: { lt: new Date(now - MAX_AGE_MS) } }, data: { alertState: 2 } });
    const items = await db.item.findMany({
      where: { alertState: 0, status: "ACTIVE", createdAt: { lte: new Date(now - DELAY_MS) }, owner: { isBlocked: false } },
      include: { owner: true },
      orderBy: { createdAt: "asc" },
      take: PER_SWEEP,
    });
    const events: NotifyEvent[] = [];
    for (const item of items) {
      const searches = await db.savedSearch.findMany({
        where: {
          userId: { not: item.ownerId },
          user: { isBlocked: false, telegramId: { not: null }, notifyTelegram: true },
          OR: [{ category: null }, { category: item.category }],
          ...(item.free ? {} : { free: false }),
          AND: [{ OR: [{ kind: null }, { kind: item.kind }] }],
        },
        include: { user: true },
        orderBy: { createdAt: "asc" },
      });
      // Матнли (аниқроқ) қидирув олдин: хабарда одам айнан нимани кутганини кўради.
      searches.sort((a, b) => Number(!!b.q) - Number(!!a.q));
      // Бир одамга бир эълон ҳақида бир марта (бир нечта қидируви мос келса ҳам).
      const notified = new Set<string>();
      for (const s of searches) {
        if (notified.has(s.userId) || !matchesSearch(s, item, isLang(s.user.lang) ? s.user.lang : null)) continue;
        const fresh = !s.windowAt || now - s.windowAt.getTime() > DAY_MS;
        if (!fresh && s.sentCount >= PER_SEARCH_DAILY) continue;
        await db.savedSearch.update({
          where: { id: s.id },
          data: fresh ? { windowAt: new Date(now), sentCount: 1 } : { sentCount: { increment: 1 } },
        });
        notified.add(s.userId);
        events.push({ type: "search_match", user: s.user as User, item, search: s });
      }
      // «Нимага алмашаман» майдонида шу буюмни сўраган эълонлар эгаларига ҳам (алоҳида созламасиз).
      const stems = titleStems(allTitles(item));
      if (stems.length) {
        const wanting = await db.item.findMany({
          where: {
            status: "ACTIVE",
            ownerId: { not: item.ownerId },
            owner: { isBlocked: false, telegramId: { not: null }, notifyTelegram: true },
            OR: stems.map((st) => ({ wants: { contains: st, mode: "insensitive" as const } })),
          },
          include: { owner: true },
          orderBy: { createdAt: "desc" },
          take: 100,
        });
        for (const mine of wanting) {
          if (notified.has(mine.ownerId) || !mine.wants) continue;
          const fresh = !mine.wantsAlertAt || now - mine.wantsAlertAt.getTime() > DAY_MS;
          if (!fresh && mine.wantsAlertCount >= PER_WANTS_DAILY) continue;
          await db.item.update({
            where: { id: mine.id },
            data: fresh ? { wantsAlertAt: new Date(now), wantsAlertCount: 1 } : { wantsAlertCount: { increment: 1 } },
          });
          notified.add(mine.ownerId);
          events.push({ type: "wants_match", user: mine.owner, item, mine });
        }
      }
      await db.item.update({ where: { id: item.id }, data: { alertState: 1 } });
    }
    return events;
  }
}
