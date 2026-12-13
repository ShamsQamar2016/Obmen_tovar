import type { Feedback, Item, Message, Offer, Report, Review, SavedSearch, User } from "@prisma/client";

export type FullOffer = Offer & {
  fromUser: User;
  toUser: User;
  offeredItem: (Item & { owner: User }) | null;
  targetItem: Item & { owner: User };
};

export type ReportFull = Report & { reporter: User | null; target: User; item: Item | null; review: Review | null };

/**
 * Таклиф ўзи ёпилганининг сабаби: traded — буюм бошқа алмашувга кетди; withdrawn — эгаси эълонни яширди/ўчирди
 * (ёки ҳисобини ўчирди); removed — эълон сайтда йўқ (админ/AI, текширув); changed — эгаси эълонни ўзгартирди
 * (уй ҳайвонлари тоифаси); notFree — буюм энди текин эмас.
 */
export type CloseReason = "traded" | "withdrawn" | "removed" | "changed" | "notFree";

export type NotifyEvent =
  | { type: "offer_new"; offer: FullOffer }
  | { type: "offer_accepted"; offer: FullOffer }
  /** auto: тизим ўзи ёпди (эгаси эмас); reason — нима сабабдан (хабар матни шунга қараб). */
  | { type: "offer_rejected"; offer: FullOffer; auto?: boolean; reason?: CloseReason }
  | { type: "offer_cancelled"; offer: FullOffer; by: string; auto?: boolean; reason?: CloseReason }
  | { type: "offer_confirmed_by_one"; offer: FullOffer; by: string }
  /** auto: бир томон тасдиқлаб, иккинчиси AUTO_COMPLETE_DAYS кун жим тургани учун ўзи якунланди. */
  | { type: "trade_completed"; offer: FullOffer; auto?: boolean }
  /**
   * Келишилган алмашув осилиб қолмасин: «confirm» — шериги тасдиқлаган, бу одам ҳали йўқ (deadline'да ўзи якунланади);
   * «idle» — ҳеч ким тасдиқламаган.
   */
  | { type: "trade_reminder"; offer: FullOffer; to: User; mode: "confirm" | "idle"; deadline: Date | null }
  | { type: "message"; offer: FullOffer; message: Message }
  | { type: "review_new"; offer: FullOffer; review: Review & { author: User } }
  /** Модератор келишилган алмашувни бекор қилди (буюм олиб ташланди ёки томон блокланди). */
  /** leftUserId — шерик ҳисобини ўчирган: хабар фақат иккинчи томонга боради. */
  /** withdrawnIds — муомаладан чиқарилган буюмлар (эгасига бошқача хабар). */
  | { type: "offer_moderated"; offer: FullOffer; leftUserId?: string; withdrawnIds?: string[] }
  /** Модератор эълонни олиб ташлади — эгасига. */
  /** reason — шикоят/AI тоифаси (SPAM, PROHIBITED…), эгасига «Сабаб:» қатори учун. */
  | { type: "item_removed"; item: Item & { owner: User }; reason?: string }
  /** Эълон админ рухсатини кутяпти (диний адабиёт) — эгасига. */
  | { type: "item_pending"; item: Item & { owner: User } }
  /** Админ эълонни тасдиқлади — эгасига. */
  | { type: "item_approved"; item: Item & { owner: User } }
  /** Telegram каналдаги эълон постига изоҳ ёзишди — эгасига. url — шу изоҳнинг Telegram'даги манзили. */
  | { type: "channel_comment"; item: Item & { owner: User }; author: string; text: string; url: string | null }
  /** «Хабар бер»: сақланган қидирувга мос янги эълон чиқди — қидирув эгасига. */
  | { type: "search_match"; user: User; item: Item & { owner: User }; search: SavedSearch }
  /** Бошқа одам эълонида «нимага алмашаман» га шу буюмни ёзган (mine — ўша одамнинг эълони). */
  | { type: "wants_match"; user: User; item: Item & { owner: User }; mine: Item }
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
