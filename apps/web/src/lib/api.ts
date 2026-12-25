import { translate, type ChainLink, type ChannelPostsPage, type Item, type SavedSearch, type Lang, type LoginStart, type LoginStatus, type Me, type Message, type Offer, type Page, type RatingSummary, type Review, type UserPublic, type ItemKind, type Currency, type RentPeriod, type Condition } from "@obmen/shared";
import { felt } from "./haptics";
import { shrinkImage } from "./image";

const rawApiUrl = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").trim().replace(/\/$/, "");
export const API_URL = /^https?:\/\//.test(rawApiUrl) ? rawApiUrl : `https://${rawApiUrl}`;
const TOKEN_KEY = "obmen_token";

/** Сервер хатоликларни шу тилда қайтаради. */
let apiLang: Lang = "uz";
export function setApiLang(l: Lang) {
  apiLang = l;
}

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public code?: string,
  ) {
    super(message);
  }
}

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  const token = getToken();
  if (token) headers.set("authorization", `Bearer ${token}`);
  headers.set("accept-language", apiLang);
  if (init.body && !(init.body instanceof FormData)) headers.set("content-type", "application/json");
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, { ...init, headers });
  } catch {
    throw new ApiError(0, translate(apiLang, "common.networkError"));
  }
  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    // Муддати ўтган токен ёки блокланган ҳисоб — сайтдан чиқарамиз.
    if (res.status === 401 || data?.error?.code === "user_blocked") setToken(null);
    throw new ApiError(res.status, data?.error?.message ?? translate(apiLang, "common.error"), data?.error?.code);
  }
  return data as T;
}

const post = <T,>(path: string, body?: unknown) =>
  request<T>(path, { method: "POST", body: body === undefined ? undefined : JSON.stringify(body) });
const patch = <T,>(path: string, body: unknown) => request<T>(path, { method: "PATCH", body: JSON.stringify(body) });

export type ReportReason = "SPAM" | "PROHIBITED" | "FRAUD" | "OFFENSIVE" | "OTHER";

export interface AdminStats {
  users: number;
  usersWeek: number;
  blocked: number;
  items: number;
  trades: number;
  tradesWeek: number;
  openReports: number;
  openFeedback: number;
}

export type FeedbackKind = "QUESTION" | "PROBLEM" | "IDEA";
export interface AdminFeedback {
  id: string;
  kind: FeedbackKind;
  text: string;
  contact: string | null;
  status: "OPEN" | "RESOLVED";
  reply: string | null;
  repliedAt: string | null;
  createdAt: string;
  /** null — кирмасдан ёзган. */
  user: { id: string; name: string; telegramUsername: string | null; telegramLinked: boolean; email: string | null; phone: string | null } | null;
}
export interface AdminUser {
  id: string;
  name: string;
  telegramUsername: string | null;
  telegramLinked: boolean;
  email: string | null;
  phone: string | null;
  isBlocked: boolean;
  createdAt: string;
  itemsCount: number;
}
export interface AdminReport {
  id: string;
  reason: ReportReason;
  text: string | null;
  status: "OPEN" | "RESOLVED";
  createdAt: string;
  resolvedAt: string | null;
  /** null — AI текширув қолдирган. */
  reporter: UserPublic | null;
  target: UserPublic & { isBlocked: boolean };
  item: { id: string; title: string; status: Item["status"]; photo: string | null } | null;
  review: { id: string; rating: number; text: string | null } | null;
}

export interface AiDescribeResult {
  title: string;
  category: string;
  description: string;
  wants: string;
  swapIdeas: string[];
  matches: { wantedBy: Item[]; forYou: Item[] };
}

export interface AiSwapResult {
  picks: { item: Item; reason: string }[];
  ideas: string[];
}

export interface ItemDetail extends Item {
  offersCount: number;
  tradesCount: number;
}

export interface Suggestions {
  items: { id: string; title: string; category: string; city: string; photo: string | null }[];
  categories: string[];
}

export interface ItemHistoryEntry {
  tradeId: string;
  date: string;
  from: UserPublic;
  to: UserPublic;
  /** Текинга берилган бўлса — null. */
  exchangedFor: Item | null;
}

export interface ItemInput {
  title: string;
  description: string;
  category: string;
  city: string;
  district?: string | null;
  wants: string | null;
  free: boolean;
  /** Эълон тури ва нархи (сотув ва ижарада). */
  kind: ItemKind;
  price: number | null;
  currency: Currency;
  negotiable: boolean;
  rentPeriod: RentPeriod | null;
  condition: Condition | null;
  photos: string[];
}

export const api = {
  config: () =>
    request<{ telegramBot: string | null; telegramChannel?: string | null; googleClientId: string | null; devLogin: boolean; passwordLogin?: boolean; mail?: boolean; ai?: boolean }>("/config"),
  register: (data: { name: string; email: string; password: string; phone: string | null; lang: Lang }) =>
    post<LoginStatus>("/auth/register", data),
  passwordLogin: (email: string, password: string) => post<LoginStatus>("/auth/login", { email, password }),
  forgotPassword: (email: string) => post<{ ok: true }>("/auth/password/forgot", { email }),
  /** Иловадаги кириш сўровини шу (сайтга кирган) ҳисоб билан тасдиқлаш. */
  appLoginConfirm: (token: string) =>
    post<{ status: "ok" | "expired" | "not_found" | "used" | "already" }>("/auth/app/confirm", { token }),
  resetPassword: (token: string, password: string) => post<LoginStatus>("/auth/password/reset", { token, password }),
  verifyEmail: (token: string) => post<{ ok: true }>("/auth/email/verify", { token }),
  resendVerify: () => post<{ ok: true; sent: boolean }>("/auth/email/resend"),
  /** Админга мурожаат (савол, муаммо, таклиф). */
  feedback: (data: { kind: FeedbackKind; text: string; contact: string | null }) => felt(post<{ ok: true }>("/feedback", data)),
  report: (data: ({ itemId: string } | { userId: string } | { reviewId: string }) & { reason: ReportReason; text: string | null }) =>
    felt(post<{ ok: true }>("/reports", data)),
  admin: {
    stats: () => request<AdminStats>("/admin/stats"),
    reports: (status: "OPEN" | "RESOLVED") => request<AdminReport[]>(`/admin/reports?status=${status}`),
    resolve: (id: string) => post<{ ok: true }>(`/admin/reports/${id}/resolve`),
    users: (q: string, blocked: boolean) =>
      request<AdminUser[]>(`/admin/users?${new URLSearchParams({ ...(q ? { q } : {}), ...(blocked ? { blocked: "1" } : {}) })}`),
    block: (id: string, blocked: boolean) => post<{ ok: true }>(`/admin/users/${id}/block`, { blocked }),
    items: (q: string, status: "ALL" | "REMOVED" | "PENDING") => request<Item[]>(`/admin/items?${new URLSearchParams({ ...(q ? { q } : {}), status })}`),
    approveItem: (id: string) => post<{ ok: true }>(`/admin/items/${id}/approve`),
    removeItem: (id: string) => post<{ ok: true }>(`/admin/items/${id}/remove`),
    restoreItem: (id: string) => post<{ ok: true }>(`/admin/items/${id}/restore`),
    deleteReview: (id: string) => request<void>(`/admin/reviews/${id}`, { method: "DELETE" }),
    feedback: (status: "OPEN" | "RESOLVED") => request<AdminFeedback[]>(`/admin/feedback?status=${status}`),
    feedbackResolve: (id: string) => post<{ ok: true }>(`/admin/feedback/${id}/resolve`),
    feedbackReply: (id: string, text: string) =>
      post<{ delivered: "telegram" | "email" | "none"; feedback: AdminFeedback }>(`/admin/feedback/${id}/reply`, { text }),
  },
  googleLogin: (credential: string) => post<LoginStatus>("/auth/google", { credential }),
  telegramLink: () => post<LoginStart>("/auth/telegram/link"),
  loginStart: () => post<LoginStart>("/auth/telegram/start"),
  loginStatus: (token: string) => request<LoginStatus>(`/auth/telegram/status?token=${encodeURIComponent(token)}`),
  devLogin: (name: string, lang: Lang) => post<LoginStatus>("/auth/dev", { name, lang }),

  me: () => request<Me>("/me"),
  deleteAccount: () => request<void>("/me", { method: "DELETE", body: JSON.stringify({ confirm: true }) }),
  updateMe: (data: Partial<Pick<Me, "name" | "city" | "phone" | "showPhone" | "bio" | "notifyTelegram" | "lang" | "avatarUrl">> & { ageConfirmed?: true }) => patch<Me>("/me", data),
  summary: () => request<{ incomingPending: number; activeTrades: number }>("/me/summary"),
  myItems: () => request<Item[]>("/me/items"),
  favorites: () => request<Item[]>("/me/favorites"),
  searches: () => request<SavedSearch[]>("/me/searches"),
  saveSearch: (body: { q: string; category: string | null; cities: string[]; free: boolean; kind?: ItemKind | null }) =>
    felt(request<SavedSearch>("/me/searches", { method: "POST", body: JSON.stringify(body) })),
  deleteSearch: (id: string) => request<void>(`/me/searches/${id}`, { method: "DELETE" }),
  favoriteIds: () => request<string[]>("/me/favorites/ids"),
  setFavorite: (id: string, on: boolean) =>
    request<{ favorite: boolean }>(`/items/${id}/favorite`, { method: on ? "PUT" : "DELETE" }),

  items: (params: Record<string, string | undefined>) => {
    const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v) as [string, string][]);
    return request<Page<Item>>(`/items?${qs}`);
  },
  /** Қидирувда ёзиш давомида таклифлар. */
  suggest: (q: string, signal?: AbortSignal) => request<Suggestions>(`/items/suggest?q=${encodeURIComponent(q)}`, { signal }),
  item: (id: string) => request<ItemDetail>(`/items/${id}`),
  similar: (id: string, limit = 12) => request<Item[]>(`/items/${id}/similar?limit=${limit}`),
  itemHistory: (id: string) => request<ItemHistoryEntry[]>(`/items/${id}/history`),
  createItem: (data: ItemInput) => felt(post<Item>("/items", data)),
  updateItem: (id: string, data: Partial<ItemInput> & { status?: "ACTIVE" | "HIDDEN" }) => felt(patch<Item>(`/items/${id}`, data)),
  deleteItem: (id: string) => request<void>(`/items/${id}`, { method: "DELETE" }),

  user: (id: string) =>
    request<{ user: UserPublic; bio: string | null; items: Item[]; tradesCount: number; rating: RatingSummary; reviews: Review[] }>(`/users/${id}`),
  chain: (id: string) => request<ChainLink[]>(`/users/${id}/chain`),

  offers: (box: "incoming" | "outgoing" | "all", item?: string) =>
    request<Offer[]>(`/offers?box=${box}${item ? `&item=${item}` : ""}`),
  offer: (id: string) => request<Offer>(`/offers/${id}`),
  /** Архивни тозалаш: танланган ёпилган таклифлар фақат ўзининг рўйхатидан ўчади. */
  hideOffers: (ids: string[]) => post<{ hidden: number }>("/offers/hide", { ids }),
  createOffer: (data: { targetItemId: string; offeredItemId: string | null; cashTopUp: number; message: string | null }) =>
    felt(post<Offer>("/offers", data)),
  offerAction: (id: string, action: "accept" | "reject" | "cancel" | "confirm") => felt(post<Offer>(`/offers/${id}/${action}`)),
  messages: (id: string, after?: string) =>
    request<Message[]>(`/offers/${id}/messages${after ? `?after=${encodeURIComponent(after)}` : ""}`),
  sendMessage: (id: string, text: string) => post<Message>(`/offers/${id}/messages`, { text }),
  review: (offerId: string, rating: number, text: string | null) => felt(post<Review>(`/offers/${offerId}/review`, { rating, text })),

  channelPosts: (before?: string | null) =>
    request<ChannelPostsPage>(`/channel/posts${before ? `?before=${encodeURIComponent(before)}` : ""}`),
  hideChannelPost: (id: string) => request<void>(`/channel/posts/${id}`, { method: "DELETE" }),

  aiDescribe: (photos: string[]) => post<AiDescribeResult>("/ai/describe", { photos }),
  aiSwap: (itemId: string, cities: string[]) => post<AiSwapResult>("/ai/swap", { itemId, cities }),

  upload: async (file: File) => {
    const fd = new FormData();
    const blob = await shrinkImage(file);
    fd.append("file", blob, blob === file ? file.name || "photo.jpg" : "photo.jpg");
    return request<{ url: string; absoluteUrl: string }>("/uploads", { method: "POST", body: fd });
  },
};
