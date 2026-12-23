import type { CategoryId, Condition, Currency, ItemKind, RentPeriod } from "./constants";

/** REMOVED — модератор олиб ташлаган. */
export type ItemStatus = "ACTIVE" | "RESERVED" | "HIDDEN" | "DELETED" | "REMOVED" | "PENDING";
export type OfferStatus = "PENDING" | "ACCEPTED" | "REJECTED" | "CANCELLED" | "COMPLETED";

export interface UserPublic {
  id: string;
  name: string;
  city: string | null;
  avatarUrl: string | null;
  telegramUsername: string | null;
  /** Телефон рақами: фақат эгаси «рақамим кўринсин»ни ёққан бўлса, акс ҳолда null. */
  phone?: string | null;
  createdAt: string;
}

export interface Me extends UserPublic {
  lang: import("./i18n").Lang;
  phone: string | null;
  /** Телефон рақами эълонларда бошқаларга кўринсинми. */
  showPhone: boolean;
  bio: string | null;
  notifyTelegram: boolean;
  telegramLinked: boolean;
  /** Google орқали кирган бўлса — Google почтаси (фақат ўзига кўринади). */
  googleEmail: string | null;
  googleLinked: boolean;
  /** Почта (фақат ўзига кўринади), тасдиқланганми ва почта+пароль билан кира оладими. */
  email: string | null;
  emailVerified: boolean;
  hasPassword: boolean;
  /** Админ панелга кира оладими. */
  isAdmin: boolean;
  /** «16 ёшдан каттаман ва шартларга розиман» деб тасдиқлаганми. */
  ageConfirmed: boolean;
}

export interface Item {
  id: string;
  title: string;
  description: string;
  category: CategoryId;
  city: string;
  /** Туман ёки шаҳар id (districts.ts), бўлмаса null. */
  district?: string | null;
  wants: string | null;
  /** «Текинга бераман»: эвазига ҳеч нарса сўралмайди (kind === "free" билан бир хил, эски илова учун). */
  free: boolean;
  /** Эълон тури: алмашув, сотув, ижара ёки текин. */
  kind: ItemKind;
  /** Сотув ва ижарада нарх (бутун сон, currency бирлигида). «Келишилади» бўлса null бўлиши мумкин. */
  price: number | null;
  currency: Currency | null;
  /** Нархи келишилади (савдолашиш мумкин). */
  negotiable: boolean;
  /** Ижарада нарх қайси муддат учун. */
  rentPeriod: RentPeriod | null;
  /** Янги ёки ишлатилган (ихтиёрий). */
  condition: Condition | null;
  photos: string[];
  status: ItemStatus;
  views: number;
  createdAt: string;
  updatedAt: string;
  owner: UserPublic;
  /**
   * Сарлавҳа ва тавсифнинг сўров тилидаги автоматик таржимаси (асл матн бошқа тилда бўлса).
   * title/description доим асл матн: таҳрирлашда шу ишлатилади.
   */
  tr?: ItemTranslation;
  /** Фақат GET /me/items: буюм келишилган алмашувда бўлса, ким тасдиқлагани. */
  deal?: ItemDeal | null;
}

export interface ItemTranslation {
  title: string;
  description: string;
  /** Асл матн тили: uz | oz | ru | en | zh | other (номаълум бўлса null). */
  from: string | null;
}

export interface ItemDeal {
  offerId: string;
  /** Мен «Алмашув бўлди»ни босганманми. */
  meConfirmed: boolean;
  /** Шерик «Алмашув бўлди»ни босганми. */
  partnerConfirmed: boolean;
}

/**
 * Таклиф ўзи ёпилганининг сабаби: traded — буюм бошқа алмашувга кетди; withdrawn — эгаси эълонни яширди/ўчирди
 * (ёки ҳисобини ўчирди); removed — эълон сайтда йўқ (админ/AI, текширув); changed — эгаси эълонни ўзгартирди
 * (уй ҳайвонлари тоифаси); notFree — буюм энди текин эмас.
 */
export type CloseReason = "traded" | "withdrawn" | "removed" | "changed" | "notFree";

export interface Offer {
  id: string;
  status: OfferStatus;
  /** Тизим ўзи ёпган бўлса (эгаси рад этмаган) — сабаби. */
  closeReason?: CloseReason | null;
  cashTopUp: number;
  message: string | null;
  fromConfirmed: boolean;
  toConfirmed: boolean;
  /** Бир томон тасдиқлаб, иккинчиси жим турса: шу вақтда алмашув ўзи якунланади. */
  autoCompleteAt: string | null;
  createdAt: string;
  updatedAt: string;
  fromUser: UserPublic;
  toUser: UserPublic;
  /** Текин буюмга сўровда null: сўровчи буюмни эвазисиз олмоқчи. */
  offeredItem: Item | null;
  targetItem: Item;
  /** Фақат битта таклифни олганда (GET /offers/:id), алмашув якунланган бўлса. */
  myReview?: Review | null;
  partnerReview?: Review | null;
}

/** Алмашувдан кейинги баҳо: 1–5 юлдузча ва ихтиёрий шарҳ. */
export interface Review {
  id: string;
  rating: number;
  text: string | null;
  createdAt: string;
  updatedAt: string;
  author: UserPublic;
}

export interface RatingSummary {
  /** Ўртача баҳо (бир хона аниқликда) ёки ҳали баҳо бўлмаса null. */
  avg: number | null;
  count: number;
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

/** «Хабар бер»: сақланган қидирув. */
export interface SavedSearch {
  id: string;
  q: string;
  category: string | null;
  cities: string[];
  free: boolean;
  /** Фақат шу турдаги эълонлар (null — барчаси). */
  kind?: ItemKind | null;
  createdAt: string;
}
