import { isFreeOnlyCategory } from "@obmen/shared";
import type { Config } from "../config";
import type { Db } from "../lib/db";
import { findAdmins, isAdmin } from "../lib/admin";
import { readPhoto, type Storage } from "../lib/storage";
import type { NotifyEvent } from "../telegram/notifier";
import type { AiClient } from "./ai";
import { holdForApproval, removeItem, upsertSystemReport } from "./moderation";

/** AI текширувига юбориладиган расмлар сони (биринчилари). */
const MAX_IMAGES = 3;

/**
 * Янги ёки ўзгарган эълонни AI орқали фонда текширади. Шубҳали бўлса — админларга шикоят,
 * аниқ тақиқланган бўлса — эълон олиб ташланади ва админ кўриб чиқиши учун шикоят қолади,
 * диний адабиёт бўлса — админ тасдиқлагунча яширилади («Текширувда»).
 * Фойдаланувчи кутиб қолмайди: текширув жавоб қайтгандан кейин ишлайди.
 */
export class AiModeration {
  private pending = new Set<Promise<void>>();

  constructor(
    private deps: {
      db: Db;
      cfg: Config;
      ai: AiClient | null;
      storage: Storage;
      emit: (events: NotifyEvent[]) => void;
      onError: (e: unknown) => void;
    },
  ) {}

  get enabled() {
    return this.deps.ai !== null;
  }

  check(itemId: string) {
    if (!this.deps.ai) return;
    const p: Promise<void> = this.run(itemId)
      .catch((e) => this.deps.onError(e))
      .finally(() => this.pending.delete(p));
    this.pending.add(p);
  }

  /** Тестлар учун: бошланган текширувлар тугашини кутади. */
  async idle() {
    while (this.pending.size) await Promise.all([...this.pending]);
  }

  private async run(itemId: string) {
    const { db, cfg, ai, storage, emit } = this.deps;
    if (!ai) return;
    const item = await db.item.findUnique({ where: { id: itemId }, include: { owner: true } });
    if (!item || !["ACTIVE", "HIDDEN", "PENDING"].includes(item.status) || isAdmin(cfg, item.owner)) return;

    const images: Buffer[] = [];
    for (const url of item.photos.slice(0, MAX_IMAGES)) {
      const buf = await readPhoto(url, { db, uploadDir: cfg.uploadDir, storage });
      if (buf) images.push(buf);
    }
    const verdict = await ai.moderate({
      title: item.title,
      description: item.description,
      wants: item.wants,
      images,
      pets: isFreeOnlyCategory(item.category),
    });
    const events: NotifyEvent[] = [];

    if (verdict.decision === "remove") {
      events.push(...(await removeItem(db, item.ownerId, item.id, verdict.reason)));
    } else if (verdict.religious && item.status !== "PENDING" && !item.approvedAt) {
      const admins = await findAdmins(db, cfg);
      events.push(...(await holdForApproval(db, admins, item.id, `🕌 AI: ${verdict.note}`)));
    }
    if (verdict.decision === "ok") return emit(events);

    const text = `🤖 AI${verdict.decision === "remove" ? " (эълон олиб ташланди)" : ""}: ${verdict.note}`;
    const report = await upsertSystemReport(db, item.id, verdict.reason, text);
    if (report) {
      const admins = await findAdmins(db, cfg);
      if (admins.length) events.push({ type: "report_new", admins, report });
    }
    emit(events);
  }
}
