import type { Item, Message, Offer, Report, Review, User } from "@prisma/client";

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
  | { type: "offer_moderated"; offer: FullOffer }
  /** Модератор эълонни олиб ташлади — эгасига. */
  | { type: "item_removed"; item: Item & { owner: User } }
  /** Янги шикоят — админларга. */
  | { type: "report_new"; admins: User[]; report: ReportFull }
  /** Паролни тиклаш ҳаволаси (хабарномалар ўчиқ бўлса ҳам юборилади). */
  | { type: "password_reset"; user: User; link: string };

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
