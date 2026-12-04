import type { Item, Message, Offer, Review, User } from "@prisma/client";

export type FullOffer = Offer & {
  fromUser: User;
  toUser: User;
  offeredItem: Item & { owner: User };
  targetItem: Item & { owner: User };
};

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
