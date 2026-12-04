import { translate, type ChainLink, type Item, type Lang, type LoginStart, type LoginStatus, type Me, type Message, type Offer, type Page, type RatingSummary, type Review, type UserPublic } from "@obmen/shared";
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
    if (res.status === 401) setToken(null);
    throw new ApiError(res.status, data?.error?.message ?? translate(apiLang, "common.error"), data?.error?.code);
  }
  return data as T;
}

const post = <T,>(path: string, body?: unknown) =>
  request<T>(path, { method: "POST", body: body === undefined ? undefined : JSON.stringify(body) });
const patch = <T,>(path: string, body: unknown) => request<T>(path, { method: "PATCH", body: JSON.stringify(body) });

export interface ItemDetail extends Item {
  offersCount: number;
  tradesCount: number;
}

export interface ItemHistoryEntry {
  tradeId: string;
  date: string;
  from: UserPublic;
  to: UserPublic;
  exchangedFor: Item;
}

export interface ItemInput {
  title: string;
  description: string;
  category: string;
  city: string;
  wants: string | null;
  photos: string[];
}

export const api = {
  config: () =>
    request<{ telegramBot: string | null; googleClientId: string | null; devLogin: boolean; passwordLogin?: boolean; mail?: boolean }>("/config"),
  register: (data: { name: string; email: string; password: string; phone: string | null; lang: Lang }) =>
    post<LoginStatus>("/auth/register", data),
  passwordLogin: (email: string, password: string) => post<LoginStatus>("/auth/login", { email, password }),
  forgotPassword: (email: string) => post<{ ok: true }>("/auth/password/forgot", { email }),
  resetPassword: (token: string, password: string) => post<LoginStatus>("/auth/password/reset", { token, password }),
  verifyEmail: (token: string) => post<{ ok: true }>("/auth/email/verify", { token }),
  resendVerify: () => post<{ ok: true; sent: boolean }>("/auth/email/resend"),
  googleLogin: (credential: string) => post<LoginStatus>("/auth/google", { credential }),
  telegramLink: () => post<LoginStart>("/auth/telegram/link"),
  loginStart: () => post<LoginStart>("/auth/telegram/start"),
  loginStatus: (token: string) => request<LoginStatus>(`/auth/telegram/status?token=${encodeURIComponent(token)}`),
  devLogin: (name: string, lang: Lang) => post<LoginStatus>("/auth/dev", { name, lang }),

  me: () => request<Me>("/me"),
  updateMe: (data: Partial<Pick<Me, "name" | "city" | "phone" | "bio" | "notifyTelegram" | "lang">>) => patch<Me>("/me", data),
  summary: () => request<{ incomingPending: number; activeTrades: number }>("/me/summary"),
  myItems: () => request<Item[]>("/me/items"),

  items: (params: Record<string, string | undefined>) => {
    const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v) as [string, string][]);
    return request<Page<Item>>(`/items?${qs}`);
  },
  item: (id: string) => request<ItemDetail>(`/items/${id}`),
  itemHistory: (id: string) => request<ItemHistoryEntry[]>(`/items/${id}/history`),
  createItem: (data: ItemInput) => post<Item>("/items", data),
  updateItem: (id: string, data: Partial<ItemInput> & { status?: "ACTIVE" | "HIDDEN" }) => patch<Item>(`/items/${id}`, data),
  deleteItem: (id: string) => request<void>(`/items/${id}`, { method: "DELETE" }),

  user: (id: string) =>
    request<{ user: UserPublic; bio: string | null; items: Item[]; tradesCount: number; rating: RatingSummary; reviews: Review[] }>(`/users/${id}`),
  chain: (id: string) => request<ChainLink[]>(`/users/${id}/chain`),

  offers: (box: "incoming" | "outgoing" | "all", item?: string) =>
    request<Offer[]>(`/offers?box=${box}${item ? `&item=${item}` : ""}`),
  offer: (id: string) => request<Offer>(`/offers/${id}`),
  createOffer: (data: { targetItemId: string; offeredItemId: string; cashTopUp: number; message: string | null }) =>
    post<Offer>("/offers", data),
  offerAction: (id: string, action: "accept" | "reject" | "cancel" | "confirm") => post<Offer>(`/offers/${id}/${action}`),
  messages: (id: string, after?: string) =>
    request<Message[]>(`/offers/${id}/messages${after ? `?after=${encodeURIComponent(after)}` : ""}`),
  sendMessage: (id: string, text: string) => post<Message>(`/offers/${id}/messages`, { text }),
  review: (offerId: string, rating: number, text: string | null) => post<Review>(`/offers/${offerId}/review`, { rating, text }),

  upload: async (file: File) => {
    const fd = new FormData();
    const blob = await shrinkImage(file);
    fd.append("file", blob, blob === file ? file.name || "photo.jpg" : "photo.jpg");
    return request<{ url: string; absoluteUrl: string }>("/uploads", { method: "POST", body: fd });
  },
};
