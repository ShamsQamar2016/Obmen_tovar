import { noMailer, type Mailer } from "../lib/mail";
import { replyToFeedback } from "../services/feedback";
import { Bot, InlineKeyboard, type Context } from "grammy";
import type { User } from "@prisma/client";
import { APP_NAME, DEFAULT_LANG, LANGS, LANG_NAMES, isLang, makeT, translate, type Lang, type TKey } from "@obmen/shared";
import type { Config } from "../config";
import type { Db } from "../lib/db";
import { HttpError } from "../lib/errors";
import { findAdmins, isAdmin } from "../lib/admin";
import { RateLimiter } from "../lib/rate-limit";
import { makeStorage } from "../lib/storage";
import { confirmLogin, createSiteLogin, linkTelegram, upsertTelegramUser } from "../services/auth";
import { ChannelComments, ChannelInbox } from "../services/channel";
import { acceptOffer, confirmTrade, rejectOffer, sendMessage } from "../services/offers";
import type { NotifyEvent } from "./notifier";
import { addSiteRow, publicUrl } from "./telegram-notifier";
import { cashLine, esc, q, tFor, userLang, who, offeredQ } from "./texts";

interface BotDeps {
  db: Db;
  cfg: Config;
  /** Мурожаатга жавобни почтага юбориш учун (Telegram'и йўқ фойдаланувчилар). */
  mailer?: Mailer;
  emit: (events: NotifyEvent[]) => void;
  log: (msg: string, err?: unknown) => void;
}

/** Фойдаланувчининг Telegram аватарини серверга юклаб олади (бир марта). */
async function fetchAvatar(bot: Bot, deps: BotDeps, user: User, telegramId: number) {
  if (user.avatarUrl) return;
  try {
    const photos = await bot.api.getUserProfilePhotos(telegramId, { limit: 1 });
    const sizes = photos.photos[0];
    if (!sizes?.length) return;
    const file = await bot.api.getFile(sizes[sizes.length - 1].file_id);
    if (!file.file_path) return;
    const res = await fetch(`https://api.telegram.org/file/bot${deps.cfg.telegram.token}/${file.file_path}`);
    if (!res.ok) return;
    const url = await makeStorage(deps.cfg, deps.db).save(Buffer.from(await res.arrayBuffer()), "image/jpeg", "avatar-");
    await deps.db.user.update({ where: { id: user.id }, data: { avatarUrl: url } });
  } catch (e) {
    deps.log("avatar fetch failed", e);
  }
}

export function langKeyboard(): InlineKeyboard {
  const kb = new InlineKeyboard();
  LANGS.forEach((l, i) => {
    kb.text(LANG_NAMES[l], `lang:${l}`);
    if (i % 2 === 1) kb.row();
  });
  return kb;
}

export function createBot(deps: BotDeps): Bot {
  const { db, cfg, emit } = deps;
  const bot = new Bot(cfg.telegram.token);

  // Каналимиз постлари (бот каналда админ бўлса келади) — «Янгиликлар» бўлимига сақланади.
  const inbox = cfg.telegram.channel
    ? new ChannelInbox({
        db,
        cfg,
        storage: makeStorage(cfg, db),
        download: async (fileId) => {
          const file = await bot.api.getFile(fileId);
          if (!file.file_path) return null;
          const res = await fetch(`https://api.telegram.org/file/bot${cfg.telegram.token}/${file.file_path}`);
          return res.ok ? Buffer.from(await res.arrayBuffer()) : null;
        },
        onError: (e) => deps.log("channel post save failed", e),
      })
    : null;
  bot.on("channel_post", (ctx) => inbox?.handle(ctx.channelPost, false));
  bot.on("edited_channel_post", (ctx) => inbox?.handle(ctx.editedChannelPost, true));

  // Гуруҳлардаги хабарлар (каналга уланган изоҳлар гуруҳи): эълон постига изоҳ ёзилса — эгасига хабар.
  // Гуруҳ хабарлари бошқа ишловчиларга ўтмайди (бот гуруҳда буйруқларга жавоб бермайди).
  const comments = new ChannelComments({ db, cfg });
  bot.chatType(["group", "supergroup"]).on("message", async (ctx) => {
    try {
      emit(await comments.handle(ctx.message));
    } catch (e) {
      deps.log("channel comment failed", e);
    }
  });

  /** Жавоб ёзишни кутаётган фойдаланувчилар: telegramId -> offerId */
  const awaitingReply = new Map<number, string>();

  async function currentUser(ctx: Context): Promise<User | null> {
    if (!ctx.from) return null;
    return db.user.findUnique({ where: { telegramId: BigInt(ctx.from.id) } });
  }

  /** Фойдаланувчи тили; рўйхатдан ўтмаган бўлса — Telegram созламасидаги тил. */
  function langOf(ctx: Context, user: User | null): Lang {
    return user ? userLang(user) : DEFAULT_LANG;
  }

  /**
   * «🌐 Сайтни очиш | 📱 Иловада очиш». Илова тугмаси сайтдаги /open саҳифасига олиб боради:
   * илова ўрнатилган бўлса — шу саҳифа иловада очилади, бўлмаса — юклаб олиш саҳифаси.
   */
  function siteKeyboard(lang: Lang, path = "/"): InlineKeyboard | undefined {
    const url = publicUrl(cfg.publicWebUrl, path);
    if (!url) return undefined;
    return new InlineKeyboard()
      .url(translate(lang, "bot.btnOpenSite"), url)
      .url(translate(lang, "bot.btnApp"), `${cfg.publicWebUrl}/open?to=${encodeURIComponent(path)}`);
  }

  /** Админ бўлса — «🛡 Админ панели» тугмаси (бўлмаса undefined). */
  function adminKeyboard(lang: Lang, base?: InlineKeyboard): InlineKeyboard | undefined {
    const url = publicUrl(cfg.publicWebUrl, "/admin");
    if (!url) return base;
    return (base ? base.row() : new InlineKeyboard()).url(translate(lang, "bot.btnAdmin"), url);
  }

  // Бот юборадиган ҳар бир хабар остида — «🌐 Сайтга кириш | 📱 Иловада очиш» (фойдаланувчи тилида).
  bot.use(async (ctx, next) => {
    let lang: Lang | null = null;
    ctx.api.config.use(async (prev, method, payload, signal) => {
      if (method === "sendMessage" || method === "sendPhoto") {
        const p = payload as { reply_markup?: unknown };
        lang ??= langOf(ctx, await currentUser(ctx));
        p.reply_markup = addSiteRow(p.reply_markup, cfg.publicWebUrl, translate(lang, "bot.btnSite"), translate(lang, "bot.btnApp"));
      }
      return prev(method, payload, signal);
    });
    await next();
  });

  // Блокланган фойдаланувчи: буйруқ ва тугмалар ишламайди, лекин админга ёзиши мумкин (оддий матн).
  bot.use(async (ctx, next) => {
    const text = ctx.message?.text;
    const isPlainText = !!text && !text.startsWith("/");
    if (!ctx.from || isPlainText || ctx.chat?.type !== "private") return next();
    const user = await currentUser(ctx);
    if (!user?.isBlocked) return next();
    const t = makeT(userLang(user));
    if (ctx.callbackQuery) await ctx.answerCallbackQuery({ text: t("bot.blocked"), show_alert: true });
    else await ctx.reply(t("bot.blocked"));
  });

  /** Админ қилиш учун керак: Render'даги ADMIN_TELEGRAM_IDS га шу рақам ёзилади. */
  bot.command("id", async (ctx) => {
    if (!ctx.from) return;
    const user = await currentUser(ctx);
    const t = makeT(langOf(ctx, user));
    // Админ қилинганини шу ерда текшириш мумкин (Render'га ID ёзилгач).
    const status = user ? `\n\n${t(isAdmin(cfg, user) ? "bot.youAreAdmin" : "bot.notAdmin")}` : "";
    await ctx.reply(t("bot.yourId", { id: String(ctx.from.id) }) + status, { parse_mode: "HTML" });
  });

  bot.command("start", async (ctx) => {
    if (!ctx.from || ctx.chat.type !== "private") return;
    const raw = ctx.match?.trim() ?? "";

    // Сайтдаги ҳисобга Telegram'ни улаш: янги ҳисоб яратмаймиз.
    if (raw.startsWith("link_")) {
      const { result, user: linked } = await linkTelegram(db, raw.slice("link_".length), ctx.from);
      const t = makeT(langOf(ctx, linked));
      const key: TKey = result === "ok" ? "bot.linkOk" : result === "taken" ? "bot.linkTaken" : "bot.linkExpired";
      await ctx.reply(t(key), { parse_mode: "HTML", reply_markup: result === "ok" && linked ? siteKeyboard(tFor(linked).lang) : undefined });
      if (result === "ok" && linked) void fetchAvatar(bot, deps, linked, ctx.from.id);
      return;
    }

    const { user } = await upsertTelegramUser(db, ctx.from);
    void fetchAvatar(bot, deps, user, ctx.from.id);
    const { t, lang } = tFor(user);
    const payload = ctx.match?.trim() ?? "";
    const admin = isAdmin(cfg, user);
    const adminNote = admin ? `\n\n${t("bot.youAreAdmin")}` : "";

    if (payload.startsWith("login_")) {
      const r = await confirmLogin(db, payload.slice("login_".length), user.id);
      // Эски (базадан тозаланган) ҳавола ҳам эскирган деб тушунтирилади.
      const key: TKey =
        r === "ok" ? "bot.loginOk" : r === "already" ? "bot.loginAlready" : r === "used" ? "bot.loginUsed" : "bot.loginExpired";
      const ok = r === "ok" || r === "already";
      const kb = r === "already" ? siteKeyboard(lang) : undefined;
      await ctx.reply(t(key) + (ok ? adminNote : ""), { parse_mode: "HTML", reply_markup: ok && admin ? adminKeyboard(lang, kb) : kb });
      return;
    }
    const kb = siteKeyboard(lang);
    await ctx.reply(t("bot.welcome", { name: esc(user.name) }) + adminNote, { parse_mode: "HTML", reply_markup: admin ? adminKeyboard(lang, kb) : kb });
  });

  /** Сайтга парол сўрамасдан кириш: бир марталик ҳавола. */
  bot.command("site", async (ctx) => {
    if (!ctx.from || ctx.chat.type !== "private") return;
    const { user } = await upsertTelegramUser(db, ctx.from);
    const { t, lang } = tFor(user);
    const token = await createSiteLogin(db, user.id);
    const url = publicUrl(cfg.publicWebUrl, `/auth/tg?t=${token}`);
    if (!url) {
      await ctx.reply(t("bot.siteLocal", { url: `${cfg.publicWebUrl}/auth/tg?t=${token}` }));
      return;
    }
    await ctx.reply(t("bot.siteLink"), {
      parse_mode: "HTML",
      reply_markup: new InlineKeyboard().url(translate(lang, "bot.btnSite"), url),
    });
  });

  bot.command("help", async (ctx) => {
    const t = makeT(langOf(ctx, await currentUser(ctx)));
    await ctx.reply(t("bot.help"), { parse_mode: "HTML" });
  });

  bot.command("lang", async (ctx) => {
    const t = makeT(langOf(ctx, await currentUser(ctx)));
    await ctx.reply(t("bot.chooseLang"), { reply_markup: langKeyboard() });
  });

  bot.callbackQuery(/^lang:(\w+)$/, async (ctx) => {
    const lang = ctx.match[1];
    if (!isLang(lang)) return ctx.answerCallbackQuery();
    const user = await currentUser(ctx);
    if (user) await db.user.update({ where: { id: user.id }, data: { lang } });
    const text = translate(lang, "bot.langSet");
    await ctx.answerCallbackQuery({ text });
    await ctx.editMessageText(text).catch(() => {});
  });

  bot.command("notify", async (ctx) => {
    const user = await currentUser(ctx);
    if (!user) return ctx.reply(makeT(langOf(ctx, null))("bot.startFirst"));
    const updated = await db.user.update({ where: { id: user.id }, data: { notifyTelegram: !user.notifyTelegram } });
    await ctx.reply(tFor(updated).t(updated.notifyTelegram ? "bot.notifyOn" : "bot.notifyOff"));
  });

  bot.command("offers", async (ctx) => {
    const user = await currentUser(ctx);
    if (!user) return ctx.reply(makeT(langOf(ctx, null))("bot.startFirst"));
    const { t, lang } = tFor(user);
    const offers = await db.offer.findMany({
      where: { toUserId: user.id, status: "PENDING" },
      include: { fromUser: true, toUser: true, offeredItem: { include: { owner: true } }, targetItem: { include: { owner: true } } },
      orderBy: { createdAt: "desc" },
      take: 10,
    });
    if (!offers.length) return ctx.reply(t("bot.noOffers"));
    for (const o of offers) {
      const kb = new InlineKeyboard()
        .text(t("bot.btnAcceptShort"), `acc:${o.id}`)
        .text(t("bot.btnRejectShort"), `rej:${o.id}`)
        .text(t("bot.btnReplyShort"), `rep:${o.id}`);
      const row = t("bot.offerRow", { from: who(o.fromUser), offered: offeredQ(o, lang), target: q(o.targetItem.title, lang) });
      await ctx.reply(row + cashLine(o, lang), { parse_mode: "HTML", reply_markup: kb });
    }
  });

  // Inline тугмалар: acc:<id>, rej:<id>, cnf:<id>, rep:<id>
  bot.callbackQuery(/^(acc|rej|cnf|rep):(.+)$/, async (ctx) => {
    const [, action, offerId] = ctx.match;
    const user = await currentUser(ctx);
    if (!user) {
      return ctx.answerCallbackQuery({ text: makeT(langOf(ctx, null))("bot.startFirst"), show_alert: true });
    }
    const { t, lang } = tFor(user);

    if (action === "rep") {
      const o = await db.offer.findUnique({ where: { id: offerId } });
      if (!o || (o.fromUserId !== user.id && o.toUserId !== user.id)) {
        return ctx.answerCallbackQuery({ text: t("bot.offerNotFound"), show_alert: true });
      }
      awaitingReply.set(ctx.from.id, offerId);
      await ctx.answerCallbackQuery();
      await ctx.reply(t("bot.replyPrompt"));
      return;
    }

    try {
      const fn = action === "acc" ? acceptOffer : action === "rej" ? rejectOffer : confirmTrade;
      const r = await fn(db, user.id, offerId);
      emit(r.events);
      const label = t(action === "acc" ? "bot.youAccepted" : action === "rej" ? "bot.youRejected" : "bot.youConfirmed");
      await ctx.answerCallbackQuery({ text: label });
      await ctx.editMessageReplyMarkup({ reply_markup: undefined }).catch(() => {});
      if (action === "acc") {
        const o = r.value;
        const contact = o.fromUser.telegramUsername ? "\n" + t("bot.contact", { username: esc(o.fromUser.telegramUsername) }) : "";
        await ctx.reply(t("bot.agreed", { target: q(o.targetItem.title, lang), offered: offeredQ(o, lang) }) + contact, {
          parse_mode: "HTML",
          reply_markup: new InlineKeyboard().text(t("bot.btnReply"), `rep:${o.id}`),
        });
      } else if (action === "cnf") {
        await ctx.reply(t(r.value.status === "COMPLETED" ? "bot.tradeDone" : "bot.waitOther"));
      }
    } catch (e) {
      if (!(e instanceof HttpError)) deps.log("callback failed", e);
      const msg = e instanceof HttpError ? t(e.key, e.params) : t("bot.genericError");
      await ctx.answerCallbackQuery({ text: msg, show_alert: true });
    }
  });

  bot.command("cancel", async (ctx) => {
    if (ctx.from) awaitingReply.delete(ctx.from.id);
    await ctx.reply(makeT(langOf(ctx, await currentUser(ctx)))("bot.cancelled"));
  });

  const supportLimit = new RateLimiter(10, 60 * 60 * 1000);

  // Оддий матн: «Жавоб ёзиш»ни босган бўлса — суҳбатга; админ жавоб қайтарса — фойдаланувчига;
  // акс ҳолда — админга (ёрдам сўрови: «паролимни унутдим», «ҳисобимни ўчиринг» ва ҳ.к.).
  bot.on("message:text", async (ctx) => {
    if (ctx.chat.type !== "private") return;
    const user = await currentUser(ctx);
    const t = makeT(langOf(ctx, user));

    // Админ ботнинг «📩 Ботга хабар» хабарига Reply қилиб жавоб ёзди.
    const replied = ctx.message.reply_to_message?.text ?? "";
    const target = /#u(\d{1,20})\s*$/.exec(replied);
    if (target && user && isAdmin(cfg, user)) {
      const to = await db.user.findUnique({ where: { telegramId: BigInt(target[1]) } });
      try {
        await ctx.api.sendMessage(Number(target[1]), makeT(to ? userLang(to) : DEFAULT_LANG)("bot.adminReply", { text: esc(ctx.message.text) }), {
          parse_mode: "HTML",
        });
        await ctx.reply(t("bot.adminReplySent"));
      } catch {
        await ctx.reply(t("bot.adminReplyFailed"));
      }
      return;
    }

    // Админ «📨 Янги мурожаат» хабарига Reply қилиб жавоб ёзди.
    const fb = /#f([a-z0-9]{10,40})\s*$/.exec(replied);
    if (fb && user && isAdmin(cfg, user)) {
      try {
        const r = await replyToFeedback(db, deps.mailer ?? noMailer, emit, fb[1], ctx.message.text.slice(0, 3000));
        const key = !r ? "bot.genericError" : r.delivered === "telegram" ? "bot.adminReplySent" : r.delivered === "email" ? "bot.feedbackReplyEmail" : "bot.feedbackReplyNone";
        await ctx.reply(t(key));
      } catch (e) {
        deps.log("feedback reply failed", e);
        await ctx.reply(t("bot.adminReplyFailed"));
      }
      return;
    }

    const offerId = awaitingReply.get(ctx.from.id);
    if (!offerId || !user || user.isBlocked) {
      const admins = (await findAdmins(db, cfg)).filter((a) => a.telegramId !== null && a.telegramId !== BigInt(ctx.from.id));
      if (!admins.length || supportLimit.blocked(String(ctx.from.id))) {
        await ctx.reply(t("bot.replyHint"));
        return;
      }
      supportLimit.hit(String(ctx.from.id));
      const from =
        esc([ctx.from.first_name, ctx.from.last_name].filter(Boolean).join(" ")) +
        (ctx.from.username ? ` (@${esc(ctx.from.username)})` : "") +
        (user?.isBlocked ? " ⛔" : "");
      for (const a of admins) {
        const ta = makeT(userLang(a));
        await ctx.api
          .sendMessage(Number(a.telegramId), ta("bot.supportNew", { from, text: esc(ctx.message.text.slice(0, 3000)), tg: String(ctx.from.id) }), {
            parse_mode: "HTML",
          })
          .catch((e) => deps.log("support forward failed", e));
      }
      await ctx.reply(t("bot.supportSent"));
      return;
    }
    try {
      const r = await sendMessage(db, user.id, offerId, ctx.message.text);
      awaitingReply.delete(ctx.from.id);
      emit(r.events);
      const o = await db.offer.findUnique({ where: { id: offerId } });
      await ctx.reply(t("bot.sent", { status: o ? t(`offerStatus.${o.status}` as TKey) : "" }));
    } catch (e) {
      awaitingReply.delete(ctx.from.id);
      await ctx.reply(e instanceof HttpError ? `⚠️ ${t(e.key, e.params)}` : t("bot.sendFailed"));
    }
  });

  bot.catch((err) => deps.log("telegram bot error", err.error));
  return bot;
}

/** Бот буйруқлари менюси ҳар бир тил учун алоҳида; тили бошқа бўлганларга ўзбекча. */
export async function setBotCommands(bot: Bot) {
  const commands = (lang: Lang) => {
    const t = makeT(lang);
    return [
      { command: "start", description: t("bot.cmdStart") },
      { command: "site", description: t("bot.cmdSite") },
      { command: "offers", description: t("bot.cmdOffers") },
      { command: "notify", description: t("bot.cmdNotify") },
      { command: "lang", description: t("bot.cmdLang") },
      { command: "help", description: t("bot.cmdHelp") },
    ];
  };
  await bot.api.setMyCommands(commands("uz"));
  for (const lang of LANGS) {
    // "oz" Telegram'да алоҳида тил коди эмас: лотинча ёзадиганларга менюни кирилл/умумий ҳолда қолдирамиз.
    if (lang === "oz") continue;
    await bot.api.setMyCommands(commands(lang), { language_code: lang });
  }
  // Ботнинг кўринадиган исми сайт ва илова номи билан бир хил бўлсин (манзили @… ўзгармайди).
  // Telegram бу сўровни камдан-кам рухсат беради, шунинг учун фақат ном фарқ қилса юборилади.
  const { name } = await bot.api.getMyName();
  if (name !== APP_NAME) await bot.api.setMyName(APP_NAME);
}
