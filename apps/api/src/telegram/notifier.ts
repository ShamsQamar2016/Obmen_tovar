import type { Feedback, Item, Message, Offer, Report, Review, User } from "@prisma/client";

export type FullOffer = Offer & {
  fromUser: User;
  toUser: User;
  offeredItem: Item & { owner: User };
  targetItem: Item & { owner: User };
};

export type ReportFull = Report & { reporter: User | null; target: User; item: Item | null; review: Review | null };

export type NotifyEvent =
  | { type: "offer_new"; offer: FullOffer }
  | { type: "offer_accepted"; offer: FullOffer }
  /** auto: буюм бошқа алмашувга кетгани учун тизим ўзи рад этди */
  | { type: "offer_rejected"; offer: FullOffer; auto?: boolean }
  | { type: "offer_cancelled"; offer: FullOffer; by: string; auto?: boolean }
  | { type: "offer_confirmed_by_one"; offer: FullOffer; by: string }
  | { type: "trade_completed"; offer: FullOffer }
  | { type: "message"; offer: FullOffer; message: Message }
  | { type: "review_new"; offer: FullOffer; review: Review & { author: User } }
  /** Модератор келишилган алмашувни бекор қилди (буюм олиб ташланди ёки томон блокланди). */
  /** leftUserId — шерик ҳисобини ўчирган: хабар фақат иккинчи томонга боради. */
  | { type: "offer_moderated"; offer: FullOffer; leftUserId?: string }
  /** Модератор эълонни олиб ташлади — эгасига. */
  | { type: "item_removed"; item: Item & { owner: User } }
  /** Эълон админ рухсатини кутяпти (диний адабиёт) — эгасига. */
  | { type: "item_pending"; item: Item & { owner: User } }
  /** Админ эълонни тасдиқлади — эгасига. */
  | { type: "item_approved"; item: Item & { owner: User } }
  /** Янги шикоят — админларга. */
  | { type: "report_new"; admins: User[]; report: ReportFull }
  /** Админга янги мурожаат (сайт/илова шаклидан). */
  | { type: "feedback_new"; admins: User[]; feedback: Feedback & { user: User | null } }
  /** Админ мурожаатга жавоб берди — фойдаланувчига (Telegram'и бор бўлса). */
  | { type: "feedback_reply"; user: User; feedback: Feedback }
  /** Илованинг янги версияси (APK) чиқди: янгисини юклаб олишга чақирув. */
  | { type: "app_release"; user: User; version: string }
  /** Паролни тиклаш ҳаволаси (хабарномалар ўчиқ бўлса ҳам юборилади). */
  | { type: "password_reset"; user: User; link: string }
  /** Админ ҳисобига кирилди — ўша админнинг ўзига огоҳлантириш. */
  | { type: "admin_login"; user: User; method: LoginMethod; ip: string; device: string; at: Date };

export type LoginMethod = "telegram" | "google" | "password" | "reset" | "dev";

export interface Notifier {
  send(event: NotifyEvent): Promise<void>;
}

/** Telegram уланмаган ҳолатда ёки тестларда ишлатилади. */
export class MemoryNotifier implements Notifier {
  events: NotifyEvent[] = [];
  async send(event: NotifyEvent) {
    this.events.push(event);
  }
  clear() {
    this.events = [];
  }
}

/** Хатолар асосий жараённи бузмаслиги учун хабарни фонда юборади. */
export function fireAndForget(notifier: Notifier, events: NotifyEvent[], log?: (e: unknown) => void) {
  for (const ev of events) {
    notifier.send(ev).catch((e) => log?.(e));
  }
}
