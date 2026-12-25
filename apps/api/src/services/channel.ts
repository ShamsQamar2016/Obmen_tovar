import { DEFAULT_LANG, categoryLabel, formatPrice, isPricedKind, kindLabel, placeLabel, translate, type Lang, type TgEntity } from "@obmen/shared";
import type { Prisma } from "@prisma/client";
import type { Config } from "../config";
import type { Db } from "../lib/db";
import { optimizeImage, type Storage } from "../lib/storage";
import { publicUrl } from "../telegram/telegram-notifier";
import type { NotifyEvent } from "../telegram/notifier";
import { esc } from "../telegram/texts";

/*
 * Telegram каналимиз билан боғлиқ иккита иш:
 * 1) ChannelInbox — каналга қўйилган постларни (бот каналда админ) базага сақлайди: иловада ва сайтда
 *    «Янгиликлар» бўлимида кўринади. Альбом (бир нечта расм) битта пост бўлади, таҳрирлар ҳам етиб келади.
 * 2) ChannelPublisher — янги эълонларни каналга чиқаради (10 дақиқадан кейин: эгаси тузатиб олиши ва
 *    AI текшируви улгуриши учун), эълон ёпилса — каналдан ўчиради.
 */

type ChannelCfg = NonNullable<Config["telegram"]["channel"]>;

/** Telegram'дан келган канал хабарининг бизга керакли қисми (grammy Message'га мос). */
export interface ChannelMessage {
  message_id: number;
  date: number;
  edit_date?: number;
  chat: { id: number; type: string; username?: string };
  media_group_id?: string;
  text?: string;
  caption?: string;
  entities?: unknown[];
  caption_entities?: unknown[];
  photo?: { file_id: string; file_size?: number; width: number; height: number }[];
  video?: unknown;
  animation?: unknown;
  video_note?: unknown;
  document?: unknown;
  audio?: unknown;
  voice?: unknown;
  poll?: unknown;
}

/** Канал постларидаги расм 20 МБ дан катта бўлса Bot API бермайди. */
const MAX_FILE = 20 * 1024 * 1024;

export function isOurChannel(ch: ChannelCfg | null, chat: { id: number; type: string; username?: string }): boolean {
  if (!ch || chat.type !== "channel") return false;
  if (ch.id) return String(chat.id) === ch.id;
  return !!chat.username && chat.username.toLowerCase() === ch.username?.toLowerCase();
}

function mediaKind(m: ChannelMessage): string | null {
  if (m.video || m.animation || m.video_note) return "video";
  if (m.poll) return "poll";
  if (m.audio || m.voice) return "audio";
  if (m.document) return "document";
  return null;
}

export class ChannelInbox {
  private chain: Promise<unknown> = Promise.resolve();

  constructor(
    private deps: {
      db: Db;
      cfg: Config;
      storage: Storage;
      /** Telegram файлини юклаб олади (getFile + файл манзили). */
      download: (fileId: string) => Promise<Buffer | null>;
      onError?: (e: unknown) => void;
    },
  ) {}

  /** Хабарлар навбат билан ишланади: альбом расмлари бир вақтда келса ҳам битта пост бўлади. */
  handle(m: ChannelMessage, edited: boolean): Promise<void> {
    const run = this.chain.then(() => this.process(m, edited)).catch((e) => this.deps.onError?.(e));
    this.chain = run;
    return run;
  }

  private async savePhoto(m: ChannelMessage): Promise<string | null> {
    const sizes = (m.photo ?? []).filter((p) => !p.file_size || p.file_size <= MAX_FILE);
    const best = sizes[sizes.length - 1];
    if (!best) return null;
    const data = await this.deps.download(best.file_id);
    if (!data) return null;
    return this.deps.storage.save(await optimizeImage(data), "image/jpeg");
  }

  private async process(m: ChannelMessage, edited: boolean): Promise<void> {
    const { db, cfg } = this.deps;
    if (!isOurChannel(cfg.telegram.channel, m.chat)) return;
    const chatId = BigInt(m.chat.id);
    const text = (m.text ?? m.caption ?? "").trim();
    const rawEntities = m.entities ?? m.caption_entities;
    const entities = rawEntities?.length ? (rawEntities as Prisma.InputJsonValue) : undefined;
    const media = mediaKind(m);

    // Альбомнинг бошқа расми ёки аввал сақланган пост.
    const existing =
      (await db.channelPost.findUnique({ where: { chatId_messageId: { chatId, messageId: m.message_id } } })) ??
      (m.media_group_id ? await db.channelPost.findFirst({ where: { chatId, mediaGroupId: m.media_group_id } }) : null);

    if (edited) {
      if (!existing) return this.process(m, false);
      // Альбомда изоҳ фақат битта расмда бўлади: изоҳсиз расм таҳрирланса, матнни ўчирмаймиз.
      if (!text && m.media_group_id) return;
      await db.channelPost.update({
        where: { id: existing.id },
        data: { text, entities: entities ?? undefined, editedAt: new Date((m.edit_date ?? m.date) * 1000) },
      });
      return;
    }

    if (existing && existing.messageId === m.message_id) return; // такрор келган хабар
    const photo = m.photo ? await this.savePhoto(m) : null;
    if (existing) {
      await db.channelPost.update({
        where: { id: existing.id },
        data: {
          photos: photo ? [...existing.photos, photo] : existing.photos,
          ...(text && !existing.text ? { text, entities } : {}),
          ...(media && !existing.media ? { media } : {}),
        },
      });
      return;
    }
    // Хизмат хабарлари (пост маҳкамланди, канал номи ўзгарди ва ҳ.к.) — сақланмайди.
    if (!text && !photo && !media) return;
    await db.channelPost.create({
      data: {
        chatId,
        messageId: m.message_id,
        mediaGroupId: m.media_group_id ?? null,
        text,
        entities,
        photos: photo ? [photo] : [],
        media,
        postedAt: new Date(m.date * 1000),
      },
    });
  }
}

/** Каналга хабар юбориш учун керакли Bot API усуллари (grammy Api мос келади). */
export interface ChannelApi {
  sendPhoto(chatId: string, photo: string, other: SendOpts & { caption: string }): Promise<{ message_id: number }>;
  sendMessage(chatId: string, text: string, other: SendOpts): Promise<{ message_id: number }>;
  deleteMessage(chatId: string, messageId: number): Promise<unknown>;
  editMessageCaption(chatId: string, messageId: number, other: EditOpts & { caption: string }): Promise<unknown>;
  editMessageText(chatId: string, messageId: number, text: string, other: EditOpts): Promise<unknown>;
}

interface SendOpts {
  parse_mode: "HTML";
  link_preview_options?: { is_disabled: boolean };
}

interface EditOpts {
  parse_mode: "HTML";
  /** Бўш клавиатура — эски постлардаги тугмаларни олиб ташлаш учун. */
  reply_markup?: { inline_keyboard: [] };
  link_preview_options?: { is_disabled: boolean };
}

/**
 * Постлар матнининг версияси. 2 — тугмалар ўрнига матн ичидаги ҳаволалар: Telegram тугмали постда
 * «Изоҳ қолдириш» (Комментарии) тугмасини кўрсатмайди.
 */
export const CHANNEL_FORMAT = 2;

const POST_DELAY_MS = 10 * 60_000;
/** Каналга фақат яқинда қўйилган эълонлар чиқади (масалан, узоқ яширилиб, кейин ёқилгани — чиқмайди). */
const MAX_AGE_MS = 3 * 24 * 3600_000;
const PER_SWEEP = 5;

interface PostItem {
  id: string;
  title: string;
  description: string;
  category: string;
  city: string;
  district?: string | null;
  wants: string | null;
  free: boolean;
  kind?: string;
  price?: bigint | null;
  currency?: string | null;
  negotiable?: boolean;
  rentPeriod?: string | null;
  photos: string[];
}

function cut(s: string, n: number): string {
  const t = s.trim();
  return t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t;
}

/** Каналдаги эълон матни (HTML, расм изоҳи 1024 белгидан ошмайди). */
export function channelCaption(it: PostItem, lang: Lang, webUrl: string): string {
  const t = (k: Parameters<typeof translate>[1], p?: Record<string, string | number>) => translate(lang, k, p);
  const lines: string[] = [];
  if (it.free) lines.push(`<b>${esc(t("free.badge"))}</b>`);
  // Сотув ва ижара: тури ва нархи биринчи қаторда («💰 Сотилади · 1 500 000 сўм»).
  const price = formatPrice(
    { kind: it.kind ?? "swap", price: it.price == null ? null : Number(it.price), currency: it.currency ?? null, negotiable: !!it.negotiable, rentPeriod: it.rentPeriod ?? null },
    lang,
  );
  if (price) lines.push(`${esc(kindLabel(it.kind!, lang))} · <b>${esc(price)}</b>`);
  lines.push(`<b>${esc(cut(it.title, 100))}</b>`);
  if (it.description.trim()) lines.push("", esc(cut(it.description, 500)));
  lines.push("");
  if (!it.free && (it.kind ?? "swap") === "swap" && it.wants?.trim()) lines.push(`🔄 ${esc(t("item.wants"))}: ${esc(cut(it.wants, 150))}`);
  // categoryLabel белгини ўзи қўшади («📦 Бошқа»).
  lines.push(`📍 ${esc(placeLabel(it.city, it.district, lang))} · ${esc(categoryLabel(it.category, lang))}`);
  const path = `/items/${it.id}`;
  const link = publicUrl(webUrl, path);
  lines.push("");
  if (link) {
    // Тугмалар эмас, ҳаволалар: тугмали постда Telegram изоҳ ёзиш тугмасини яширади.
    const btn = isPricedKind(it.kind) ? (it.kind === "rent" ? "rent.contact" : "sale.contact") : "channel.btnOffer";
    lines.push(`<a href="${esc(link)}">${esc(t(btn))}</a>`);
    lines.push(`<a href="${esc(`${webUrl}/open?to=${encodeURIComponent(path)}`)}">${esc(t("bot.btnApp"))}</a>`);
  } else {
    // Сайт манзили маҳаллий (тест): оддий матн.
    lines.push(`${webUrl}${path}`);
  }
  return lines.join("\n");
}

/** «Янгиликлар»даги эълон: каналга чиққан эълон матни (сарлавҳа, нархи, тавсифи) ва сайтдаги ҳаволаси. */
export function newsText(it: PostItem, lang: Lang, webUrl: string): { text: string; entities: TgEntity[] } {
  const entities: TgEntity[] = [];
  let text = "";
  const add = (s: string, e?: Omit<TgEntity, "offset" | "length">) => {
    if (e) entities.push({ ...e, offset: text.length, length: s.length });
    text += s;
  };
  add(cut(it.title, 100), { type: "bold" });
  const price = formatPrice(
    { kind: it.kind ?? "swap", price: it.price == null ? null : Number(it.price), currency: it.currency ?? null, negotiable: !!it.negotiable, rentPeriod: it.rentPeriod ?? null },
    lang,
  );
  add(`\n${kindLabel(it.free ? "free" : (it.kind ?? "swap"), lang)}${price ? ` · ${price}` : ""} · ${placeLabel(it.city, it.district, lang)}`);
  if (it.description.trim()) add(`\n\n${cut(it.description, 300)}`);
  const link = publicUrl(webUrl, `/items/${it.id}`);
  if (link) {
    add("\n\n");
    add(translate(lang, "swap.open"), { type: "text_link", url: link });
  }
  return { text, entities };
}

export class ChannelPublisher {
  constructor(
    private deps: {
      db: Db;
      cfg: Config;
      api: ChannelApi;
      lang?: Lang;
      now?: () => Date;
      onError?: (e: unknown) => void;
    },
  ) {}

  get enabled(): boolean {
    return !!this.deps.cfg.telegram.channel?.autopost;
  }

  private get chatId(): string {
    const ch = this.deps.cfg.telegram.channel!;
    return ch.id ?? `@${ch.username}`;
  }

  private async publish(it: PostItem): Promise<number> {
    const { api, cfg } = this.deps;
    const lang = this.deps.lang ?? DEFAULT_LANG;
    const caption = channelCaption(it, lang, cfg.publicWebUrl);
    const photo = it.photos[0];
    const abs = photo ? (photo.startsWith("http") ? photo : `${cfg.publicApiUrl}${photo}`) : null;
    if (abs && /^https:\/\//.test(abs)) {
      const m = await api.sendPhoto(this.chatId, abs, { caption, parse_mode: "HTML" });
      return m.message_id;
    }
    const m = await api.sendMessage(this.chatId, caption, { parse_mode: "HTML", link_preview_options: { is_disabled: true } });
    return m.message_id;
  }

  /** Ёпилган эълон: каналдан ўчиради; ўчириб бўлмаса (эски хабар) — «ёпилган» деб белгилайди. */
  private async withdraw(msgId: number) {
    const { api } = this.deps;
    const note = `<i>${esc(translate(this.deps.lang ?? DEFAULT_LANG, "channel.closed"))}</i>`;
    try {
      await api.deleteMessage(this.chatId, msgId);
    } catch {
      await api
        .editMessageCaption(this.chatId, msgId, { caption: note, parse_mode: "HTML" })
        .catch(() => api.editMessageText(this.chatId, msgId, note, { parse_mode: "HTML" }))
        .catch(() => {});
    }
  }

  /** Фонда (ҳар 2 дақиқада): янги эълонларни чиқаради, ёпилганларини олиб ташлайди. */
  async sweep(): Promise<{ posted: number; removed: number }> {
    if (!this.enabled) return { posted: 0, removed: 0 };
    const { db } = this.deps;
    const now = (this.deps.now ?? (() => new Date()))().getTime();

    // Узоқ навбатда қолиб кетганлар (масалан, админ тасдиғини кутганлар) энди чиқмайди.
    await db.item.updateMany({ where: { channelState: 0, createdAt: { lt: new Date(now - MAX_AGE_MS) } }, data: { channelState: 3 } });

    const ready = await db.item.findMany({
      where: {
        channelState: 0,
        status: "ACTIVE",
        createdAt: { lte: new Date(now - POST_DELAY_MS) },
        owner: { isBlocked: false },
      },
      orderBy: { createdAt: "asc" },
      take: PER_SWEEP,
    });
    let posted = 0;
    for (const it of ready) {
      try {
        const msgId = await this.publish(it);
        await db.item.update({ where: { id: it.id }, data: { channelState: 1, channelMsgId: msgId, channelFmt: CHANNEL_FORMAT } });
        posted++;
      } catch (e) {
        this.deps.onError?.(e);
        await db.item.update({
          where: { id: it.id },
          data: { channelTries: { increment: 1 }, ...(it.channelTries + 1 >= 3 ? { channelState: 3 } : {}) },
        });
      }
    }

    const closed = await db.item.findMany({
      where: { channelState: 1, status: { notIn: ["ACTIVE", "RESERVED"] } },
      select: { id: true, channelMsgId: true },
      take: 20,
    });
    for (const it of closed) {
      if (it.channelMsgId) await this.withdraw(it.channelMsgId);
      await db.item.update({ where: { id: it.id }, data: { channelState: 2 } });
    }
    await this.refreshOld();
    return { posted, removed: closed.length };
  }

  /** Эски кўринишдаги постлар (тугмали) янги матн билан алмаштирилади — изоҳ ёзиш тугмаси пайдо бўлади. */
  private async refreshOld() {
    const { db, api, cfg } = this.deps;
    const lang = this.deps.lang ?? DEFAULT_LANG;
    const old = await db.item.findMany({
      where: { channelState: 1, channelFmt: { lt: CHANNEL_FORMAT }, channelMsgId: { not: null }, status: { in: ["ACTIVE", "RESERVED"] } },
      take: PER_SWEEP,
    });
    for (const it of old) {
      const caption = channelCaption(it, lang, cfg.publicWebUrl);
      const opts = { parse_mode: "HTML" as const, reply_markup: { inline_keyboard: [] as [] } };
      try {
        await api
          .editMessageCaption(this.chatId, it.channelMsgId!, { ...opts, caption })
          .catch(() => api.editMessageText(this.chatId, it.channelMsgId!, caption, { ...opts, link_preview_options: { is_disabled: true } }));
      } catch (e) {
        // Хабар ўчирилган ёки ўзгармаган — қайта уринмаймиз.
        this.deps.onError?.(e);
      }
      await db.item.update({ where: { id: it.id }, data: { channelFmt: CHANNEL_FORMAT } });
    }
  }
}

/** Изоҳлар гуруҳидан келган хабар (grammy Message'га мос, керакли қисми). */
export interface GroupMessage {
  message_id: number;
  message_thread_id?: number;
  chat: { id: number; type: string };
  from?: { id: number; is_bot: boolean; first_name: string; last_name?: string; username?: string };
  /** Аноним админ ёки каналнинг ўзи номидан ёзилган. */
  sender_chat?: { id: number };
  is_automatic_forward?: boolean;
  forward_origin?: { type: string; chat?: { id: number; type: string; username?: string }; message_id?: number };
  reply_to_message?: GroupMessage;
  text?: string;
  caption?: string;
  photo?: unknown;
  video?: unknown;
  animation?: unknown;
  voice?: unknown;
  audio?: unknown;
  video_note?: unknown;
  sticker?: unknown;
  document?: unknown;
}

/** Бир одам бир эълонга соатига 5 тадан ортиқ изоҳ ёзса, эгасини безовта қилмаймиз. */
const COMMENT_LIMIT = 5;
const COMMENT_WINDOW_MS = 3600_000;

function commentText(m: GroupMessage): string {
  const text = (m.text ?? m.caption ?? "").trim();
  const media = m.photo ? "📷" : m.video || m.animation || m.video_note ? "🎬" : m.voice || m.audio ? "🎤" : m.sticker ? "🙂" : m.document ? "📎" : "";
  const all = [media, text].filter(Boolean).join(" ");
  return all.length > 500 ? `${all.slice(0, 499)}…` : all;
}

/**
 * Каналдаги эълон постига ёзилган изоҳлар (каналга уланган гуруҳда): эълон эгасига Telegram'да хабар боради.
 * Бот гуруҳда админ бўлиши керак (шунда ҳамма хабарни кўради).
 */
export class ChannelComments {
  private hits = new Map<string, number[]>();

  constructor(private deps: { db: Db; cfg: Config; now?: () => number }) {}

  private fromOurChannel(m: GroupMessage | undefined): number | null {
    const o = m?.forward_origin;
    if (!m?.is_automatic_forward || o?.type !== "channel" || !o.chat || !o.message_id) return null;
    return isOurChannel(this.deps.cfg.telegram.channel, o.chat) ? o.message_id : null;
  }

  private limited(key: string): boolean {
    const now = (this.deps.now ?? Date.now)();
    const recent = (this.hits.get(key) ?? []).filter((t) => now - t < COMMENT_WINDOW_MS);
    if (recent.length >= COMMENT_LIMIT) return true;
    recent.push(now);
    this.hits.set(key, recent);
    if (this.hits.size > 5000) this.hits.clear();
    return false;
  }

  async handle(m: GroupMessage): Promise<NotifyEvent[]> {
    const { db, cfg } = this.deps;
    if (!cfg.telegram.channel || (m.chat.type !== "supergroup" && m.chat.type !== "group")) return [];
    const groupId = BigInt(m.chat.id);

    // Каналдаги пост гуруҳга ўзи кўчирилди: изоҳлар шу хабарга «ип» бўлиб боғланади.
    const posted = this.fromOurChannel(m);
    if (posted) {
      await db.item.updateMany({ where: { channelMsgId: posted }, data: { channelGroupId: groupId, channelThreadId: m.message_id } });
      return [];
    }

    // Изоҳ: постнинг ўзига жавоб ёки шу постнинг изоҳлари ичида (бошқа изоҳга жавоб).
    const direct = this.fromOurChannel(m.reply_to_message);
    const thread = m.message_thread_id ?? m.reply_to_message?.message_thread_id;
    const item = direct
      ? await db.item.findFirst({ where: { channelMsgId: direct }, include: { owner: true } })
      : thread
        ? await db.item.findFirst({ where: { channelGroupId: groupId, channelThreadId: thread }, include: { owner: true } })
        : null;
    if (!item || !m.from || m.from.is_bot || m.sender_chat) return [];
    if (item.status !== "ACTIVE" && item.status !== "RESERVED") return [];
    // Эгасининг ўзи ёзган изоҳ — ўзига хабар бермаймиз.
    if (item.owner.telegramId !== null && item.owner.telegramId === BigInt(m.from.id)) return [];
    const text = commentText(m);
    if (!text || this.limited(`${item.id}:${m.from.id}`)) return [];

    const name = [m.from.first_name, m.from.last_name].filter(Boolean).join(" ").slice(0, 60);
    const author = m.from.username ? `${name} (@${m.from.username})` : name;
    const ch = cfg.telegram.channel;
    const url = ch.username && item.channelMsgId ? `https://t.me/${ch.username}/${item.channelMsgId}?comment=${m.message_id}` : null;
    return [{ type: "channel_comment", item, author, text, url }];
  }
}
