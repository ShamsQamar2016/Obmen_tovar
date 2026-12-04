import type { CategoryId } from "./constants";

export type ItemStatus = "ACTIVE" | "RESERVED" | "HIDDEN" | "DELETED";
export type OfferStatus = "PENDING" | "ACCEPTED" | "REJECTED" | "CANCELLED" | "COMPLETED";

export interface UserPublic {
  id: string;
  name: string;
  city: string | null;
  avatarUrl: string | null;
  telegramUsername: string | null;
  createdAt: string;
}

export interface Me extends UserPublic {
  lang: import("./i18n").Lang;
  phone: string | null;
  bio: string | null;
  notifyTelegram: boolean;
  telegramLinked: boolean;
}

export interface Item {
  id: string;
  title: string;
  description: string;
  category: CategoryId;
  city: string;
  wants: string | null;
  photos: string[];
  status: ItemStatus;
  views: number;
  createdAt: string;
  updatedAt: string;
  owner: UserPublic;
}

export interface Offer {
  id: string;
  status: OfferStatus;
  cashTopUp: number;
  message: string | null;
  fromConfirmed: boolean;
  toConfirmed: boolean;
  createdAt: string;
  updatedAt: string;
  fromUser: UserPublic;
  toUser: UserPublic;
  offeredItem: Item;
  targetItem: Item;
}

export interface Message {
  id: string;
  offerId: string;
  senderId: string;
  text: string;
  createdAt: string;
}

/** Фойдаланувчи алмашув занжирининг бир ҳалқаси: нима берди, нима олди. */
export interface ChainLink {
  tradeId: string;
  date: string;
  gave: Item;
  got: Item;
  partner: UserPublic;
  /** Мусбат: фойдаланувчи пул қўшди; манфий: фойдаланувчи пул олди. */
  cash: number;
}

export interface Page<T> {
  items: T[];
  nextCursor: string | null;
}

export interface LoginStart {
  token: string;
  botUrl: string;
  expiresAt: string;
}

export type LoginStatus =
  | { status: "pending" }
  | { status: "expired" }
  | { status: "ok"; token: string; user: Me };
