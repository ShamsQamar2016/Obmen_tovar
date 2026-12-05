import { translate, type ChainLink, type Item, type Lang, type LoginStart, type LoginStatus, type Me, type Message, type Offer, type Page, type RatingSummary, type Review, type UserPublic } from "@obmen/shared";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

/**
 * API манзили. Телефонда синаётганда localhost ишламайди —
 * компьютерингизнинг локал IP манзилини қўйинг: EXPO_PUBLIC_API_URL=http://192.168.1.10:4000
 */
export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:4000").replace(/\/$/, "");
const TOKEN_KEY = "obmen_token";

let token: string | null = null;

/** Сервер хатоликларни шу тилда қайтаради. */
let apiLang: Lang = "uz";
export function setApiLang(l: Lang) {
  apiLang = l;
}

/** Кичик калит-қиймат хотираси: телефонда шифрланган SecureStore, браузерда localStorage. */
export const kv =
  Platform.OS === "web"
    ? {
        get: async (k: string) => globalThis.localStorage?.getItem(k) ?? null,
        set: async (k: string, v: string) => globalThis.localStorage?.setItem(k, v),
        del: async (k: string) => globalThis.localStorage?.removeItem(k),
      }
    : {
        get: (k: string) => SecureStore.getItemAsync(k),
        set: (k: string, v: string) => SecureStore.setItemAsync(k, v),
        del: (k: string) => SecureStore.deleteItemAsync(k),
      };

export async function loadToken() {
  token = await kv.get(TOKEN_KEY);
  return token;
}

export async function saveToken(t: string | null) {
  token = t;
  if (t) await kv.set(TOKEN_KEY, t);
  else await kv.del(TOKEN_KEY);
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

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = { ...(init.headers as Record<string, string>) };
  if (token) headers.authorization = `Bearer ${token}`;
  headers["accept-language"] = apiLang;
  if (init.body && !(init.body instanceof FormData)) headers["content-type"] = "application/json";
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, { ...init, headers });
  } catch {
    throw new ApiError(0, translate(apiLang, "common.networkError"));
  }
  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, data?.error?.message ?? translate(apiLang, "common.error"), data?.error?.code);
  return data as T;
}

const post = <T,>(path: string, body?: unknown) =>
  request<T>(path, { method: "POST", body: body === undefined ? undefined : JSON.stringify(body) });
const patch = <T,>(path: string, body: unknown) => request<T>(path, { method: "PATCH", body: JSON.stringify(body) });

export interface ItemDetail extends Item {
  offersCount: number;
  tradesCount: number;
}

export interface ItemInput {
  title: string;
  description: string;
  category: string;
  city: string;
  wants: string | null;
  photos: string[];
}

/** AI жавоби: эълон майдонлари, алмашиш ғоялари ва сайтдаги мос эълонлар. */
export interface AiDescribeResult {
  title: string;
  category: string;
  description: string;
  wants: string;
  swapIdeas: string[];
  matches: { wantedBy: Item[]; forYou: Item[] };
}

export const api = {
  config: () => request<{ telegramBot: string | null; devLogin: boolean; ai?: boolean }>("/config"),
  loginStart: () => post<LoginStart>("/auth/telegram/start"),
  loginStatus: (t: string) => request<LoginStatus>(`/auth/telegram/status?token=${encodeURIComponent(t)}`),
  devLogin: (name: string, lang: Lang) => post<LoginStatus>("/auth/dev", { name, lang }),

  me: () => request<Me>("/me"),
  updateMe: (data: Partial<Pick<Me, "name" | "city" | "phone" | "bio" | "notifyTelegram" | "lang">>) => patch<Me>("/me", data),
  summary: () => request<{ incomingPending: number; activeTrades: number }>("/me/summary"),
  myItems: () => request<Item[]>("/me/items"),

  items: (params: Record<string, string | undefined>) => {
    const qs = Object.entries(params)
      .filter(([, v]) => v)
      .map(([k, v]) => `${k}=${encodeURIComponent(v!)}`)
      .join("&");
    return request<Page<Item>>(`/items?${qs}`);
  },
  item: (id: string) => request<ItemDetail>(`/items/${id}`),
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

  /** Телефондаги расмни серверга юклайди. */
  aiDescribe: (photos: string[]) => post<AiDescribeResult>("/ai/describe", { photos }),

  upload: (file: { uri: string; name: string; type: string }) => {
    const fd = new FormData();
    // React Native'да файл {uri, name, type} кўринишида юборилади.
    fd.append("file", file as unknown as Blob);
    return request<{ url: string; absoluteUrl: string }>("/uploads", { method: "POST", body: fd });
  },
};
