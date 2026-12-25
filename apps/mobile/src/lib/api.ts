import { translate, type ChainLink, type ChannelPostsPage, type Item, type Lang, type LoginStart, type LoginStatus, type Me, type Message, type Offer, type Page, type RatingSummary, type Review, type SavedSearch, type UserPublic, type ItemKind, type Currency, type RentPeriod, type Condition } from "@obmen/shared";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

/**
 * API манзили. Телефонда синаётганда localhost ишламайди —
 * компьютерингизнинг локал IP манзилини қўйинг: EXPO_PUBLIC_API_URL=http://192.168.1.10:4000
 */
export const API_URL = (
  process.env.EXPO_PUBLIC_API_URL ?? (__DEV__ ? "http://localhost:4000" : "https://obmen-tovar-api.onrender.com")
).replace(/\/$/, "");
/**
 * Сайт манзили: Google ва почта орқали кириш сайтда бўлади.
 * Иккала манзил ҳам ишчи (release) йиғмада ўзгарувчи берилмаса ишчи серверга қарайди:
 * «ҳавода янгилаш» (EAS Update) ўзгарувчисиз йиғилса ҳам илова localhost'га уланиб қолмайди.
 */
export const WEB_URL = (process.env.EXPO_PUBLIC_WEB_URL ?? (__DEV__ ? "http://localhost:3000" : "https://almashaman.uz")).replace(/\/$/, "");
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

/**
 * Сақланган калит бир марта ўқилади ва ҳар бир сўров шуни кутади: илова ҳаволадан
 * (Telegram, App Links) тўғридан-тўғри экранга очилганда сўров калитсиз кетиб қолмасин.
 */
let tokenSet = false;
let tokenReady: Promise<void> | null = null;
function ensureToken() {
  tokenReady ??= kv.get(TOKEN_KEY).then(
    (t) => {
      if (!tokenSet) token = t;
    },
    () => {},
  );
  return tokenReady;
}

export async function loadToken() {
  await ensureToken();
  return token;
}

export async function saveToken(t: string | null) {
  tokenSet = true;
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
  await ensureToken();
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

let actionResult: (ok: boolean) => void = () => {};
/** Одам бошлаган иш (таклиф, эълон, хабар…) битганда ёки хато берганда чақирилади: телефон титрайди (lib/haptics.ts). */
export function onActionResult(fn: (ok: boolean) => void) {
  actionResult = fn;
}
function act<T>(work: Promise<T>): Promise<T> {
  work.then(
    () => actionResult(true),
    () => actionResult(false),
  );
  return work;
}

export interface ItemDetail extends Item {
  offersCount: number;
  tradesCount: number;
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

/** AI жавоби: эълон майдонлари, алмашиш ғоялари ва сайтдаги мос эълонлар. */
export interface AiDescribeResult {
  title: string;
  category: string;
  description: string;
  wants: string;
  swapIdeas: string[];
  matches: { wantedBy: Item[]; forYou: Item[] };
}

/** Шикоят сабаби (сайтдаги билан бир хил). */
export type ReportReason = "SPAM" | "PROHIBITED" | "FRAUD" | "OFFENSIVE" | "OTHER";

export const api = {
  appLatest: () => request<{ version: string | null; apkUrl: string }>("/app/latest"),
  config: () => request<{ telegramBot: string | null; telegramChannel?: string | null; devLogin: boolean; ai?: boolean }>("/config"),
  channelPosts: (before?: string | null) =>
    request<ChannelPostsPage>(`/channel/posts${before ? `?before=${encodeURIComponent(before)}` : ""}`),
  hideChannelPost: (id: string) => act(request<void>(`/channel/posts/${id}`, { method: "DELETE" })),
  loginStart: () => post<LoginStart>("/auth/telegram/start"),
  /** Админга мурожаат (савол, муаммо, таклиф). */
  feedback: (data: { kind: "QUESTION" | "PROBLEM" | "IDEA"; text: string; contact: string | null }) => act(post<{ ok: true }>("/feedback", data)),
  /** Сайт орқали кириш (Google, почта) учун токен: сайт уни тасдиқлайди, илова loginStatus билан кутади. */
  appLoginStart: () => post<{ token: string; expiresAt: string }>("/auth/app/start"),
  loginStatus: (t: string) => request<LoginStatus>(`/auth/telegram/status?token=${encodeURIComponent(t)}`),
  devLogin: (name: string, lang: Lang) => post<LoginStatus>("/auth/dev", { name, lang }),

  me: () => request<Me>("/me"),
  deleteAccount: () => request<void>("/me", { method: "DELETE", body: JSON.stringify({ confirm: true }) }),
  updateMe: (data: Partial<Pick<Me, "name" | "city" | "phone" | "showPhone" | "bio" | "notifyTelegram" | "lang" | "avatarUrl">> & { ageConfirmed?: true }) => patch<Me>("/me", data),
  summary: () => request<{ incomingPending: number; activeTrades: number }>("/me/summary"),
  myItems: () => request<Item[]>("/me/items"),
  favorites: () => request<Item[]>("/me/favorites"),
  searches: () => request<SavedSearch[]>("/me/searches"),
  saveSearch: (body: { q: string; category: string | null; cities: string[]; free: boolean; kind?: ItemKind | null }) =>
    act(request<SavedSearch>("/me/searches", { method: "POST", body: JSON.stringify(body) })),
  deleteSearch: (id: string) => act(request<void>(`/me/searches/${id}`, { method: "DELETE" })),
  favoriteIds: () => request<string[]>("/me/favorites/ids"),
  setFavorite: (id: string, on: boolean) =>
    request<{ favorite: boolean }>(`/items/${id}/favorite`, { method: on ? "PUT" : "DELETE" }),

  items: (params: Record<string, string | undefined>) => {
    const qs = Object.entries(params)
      .filter(([, v]) => v)
      .map(([k, v]) => `${k}=${encodeURIComponent(v!)}`)
      .join("&");
    return request<Page<Item>>(`/items?${qs}`);
  },
  /** Қидирувда ёзиш давомида таклифлар. */
  suggest: (q: string) =>
    request<{ items: { id: string; title: string; category: string; city: string; photo: string | null }[]; categories: string[] }>(
      `/items/suggest?q=${encodeURIComponent(q)}`,
    ),
  item: (id: string) => request<ItemDetail>(`/items/${id}`),
  similar: (id: string, limit = 12) => request<Item[]>(`/items/${id}/similar?limit=${limit}`),
  createItem: (data: ItemInput) => act(post<Item>("/items", data)),
  updateItem: (id: string, data: Partial<ItemInput> & { status?: "ACTIVE" | "HIDDEN" }) => act(patch<Item>(`/items/${id}`, data)),
  deleteItem: (id: string) => act(request<void>(`/items/${id}`, { method: "DELETE" })),

  user: (id: string) =>
    request<{ user: UserPublic; bio: string | null; items: Item[]; tradesCount: number; rating: RatingSummary; reviews: Review[] }>(`/users/${id}`),
  chain: (id: string) => request<ChainLink[]>(`/users/${id}/chain`),

  offers: (box: "incoming" | "outgoing" | "all", item?: string) =>
    request<Offer[]>(`/offers?box=${box}${item ? `&item=${item}` : ""}`),
  offer: (id: string) => request<Offer>(`/offers/${id}`),
  /** Архивни тозалаш: танланган ёпилган таклифлар фақат ўзининг рўйхатидан ўчади. */
  hideOffers: (ids: string[]) => act(post<{ hidden: number }>("/offers/hide", { ids })),
  createOffer: (data: { targetItemId: string; offeredItemId: string | null; cashTopUp: number; message: string | null }) =>
    act(post<Offer>("/offers", data)),
  offerAction: (id: string, action: "accept" | "reject" | "cancel" | "confirm") => act(post<Offer>(`/offers/${id}/${action}`)),
  messages: (id: string, after?: string) =>
    request<Message[]>(`/offers/${id}/messages${after ? `?after=${encodeURIComponent(after)}` : ""}`),
  sendMessage: (id: string, text: string) => act(post<Message>(`/offers/${id}/messages`, { text })),
  review: (offerId: string, rating: number, text: string | null) => act(post<Review>(`/offers/${offerId}/review`, { rating, text })),

  report: (data: ({ itemId: string } | { userId: string } | { reviewId: string }) & { reason: ReportReason; text: string | null }) =>
    act(post<{ ok: true }>("/reports", data)),

  /** AI расмга қараб эълонни тўлдиради. */
  aiDescribe: (photos: string[]) => act(post<AiDescribeResult>("/ai/describe", { photos })),
  aiSwap: (itemId: string, cities: string[]) => act(post<{ picks: { item: Item; reason: string }[]; ideas: string[] }>("/ai/swap", { itemId, cities })),

  /** Телефондаги расмни серверга юклайди. */
  upload: async (file: { uri: string; name: string; type: string }) => {
    if (Platform.OS === "web") {
      const blob = await (await fetch(file.uri)).blob();
      const fd = new FormData();
      fd.append("file", blob, file.name);
      return request<{ url: string; absoluteUrl: string }>("/uploads", { method: "POST", body: fd });
    }
    return uploadNative(file);
  },
};

/**
 * Телефонда файлни XMLHttpRequest орқали юборамиз: Expo'нинг янги fetch'и FormData ичидаги
 * {uri, name, type} файлини юбора олмайди («серверга уланиб бўлмади» хатоси), React Native XHR эса юборади.
 */
function uploadNative(file: { uri: string; name: string; type: string }): Promise<{ url: string; absoluteUrl: string }> {
  return new Promise((resolve, reject) => {
    const fd = new FormData();
    fd.append("file", file as unknown as Blob);
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${API_URL}/uploads`);
    if (token) xhr.setRequestHeader("authorization", `Bearer ${token}`);
    xhr.setRequestHeader("accept-language", apiLang);
    xhr.timeout = 120_000;
    xhr.onload = () => {
      let data: { url?: string; absoluteUrl?: string; error?: { message?: string; code?: string } } | null = null;
      try {
        data = JSON.parse(xhr.responseText);
      } catch {
        data = null;
      }
      if (xhr.status >= 200 && xhr.status < 300 && data?.url) return resolve(data as { url: string; absoluteUrl: string });
      reject(new ApiError(xhr.status, data?.error?.message ?? translate(apiLang, "common.error"), data?.error?.code));
    };
    xhr.onerror = () => reject(new ApiError(0, translate(apiLang, "common.networkError")));
    xhr.ontimeout = () => reject(new ApiError(0, translate(apiLang, "common.networkError")));
    xhr.send(fd);
  });
}
