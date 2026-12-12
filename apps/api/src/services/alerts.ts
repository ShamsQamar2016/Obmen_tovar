import type { Item, SavedSearch, User } from "@prisma/client";
import type { Db } from "../lib/db";
import { scriptVariants } from "../lib/translit";
import type { NotifyEvent } from "../telegram/notifier";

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

type Filters = Pick<SavedSearch, "q" | "category" | "cities" | "free">;
type ItemText = Pick<Item, "title" | "description" | "wants" | "category" | "city" | "free">;

/** Сайтдаги қидирув билан бир хил қоида: сўз (кирилл/лотин фарқсиз) номида, тавсифида ёки «нимага алмашади»да бор. */
export function matchesSearch(s: Filters, it: ItemText): boolean {
  if (s.category && s.category !== it.category) return false;
  if (s.cities.length && !s.cities.includes(it.city)) return false;
  if (s.free && !it.free) return false;
  const q = s.q.trim();
  if (!q) return true;
  const hay = [it.title, it.description, it.wants ?? ""].join("\n").toLowerCase();
  return scriptVariants(q).some((v) => hay.includes(v));
}

/**
 * «Хабар бер»: янги эълонларни сақланган қидирувлар билан солиштиради ва мос келганларга хабар беради.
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
        },
        include: { user: true },
        orderBy: { createdAt: "asc" },
      });
      // Матнли (аниқроқ) қидирув олдин: хабарда одам айнан нимани кутганини кўради.
      searches.sort((a, b) => Number(!!b.q) - Number(!!a.q));
      // Бир одамга бир эълон ҳақида бир марта (бир нечта қидируви мос келса ҳам).
      const notified = new Set<string>();
      for (const s of searches) {
        if (notified.has(s.userId) || !matchesSearch(s, item)) continue;
        const fresh = !s.windowAt || now - s.windowAt.getTime() > DAY_MS;
        if (!fresh && s.sentCount >= PER_SEARCH_DAILY) continue;
        await db.savedSearch.update({
          where: { id: s.id },
          data: fresh ? { windowAt: new Date(now), sentCount: 1 } : { sentCount: { increment: 1 } },
        });
        notified.add(s.userId);
        events.push({ type: "search_match", user: s.user as User, item, search: s });
      }
      await db.item.update({ where: { id: item.id }, data: { alertState: 1 } });
    }
    return events;
  }
}
