import { randomBytes } from "node:crypto";
import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { Bot, InlineKeyboard, type Context } from "grammy";
import type { User } from "@prisma/client";
import { OFFER_STATUS_LABELS } from "@obmen/shared";
import type { Config } from "../config";
import type { Db } from "../lib/db";
import { HttpError } from "../lib/errors";
import { confirmLogin, upsertTelegramUser } from "../services/auth";
import { acceptOffer, confirmTrade, rejectOffer, sendMessage } from "../services/offers";
import type { NotifyEvent } from "./notifier";
import { publicUrl } from "./telegram-notifier";
import { HELP, WELCOME, cashLine, esc, q, who } from "./texts";

interface BotDeps {
  db: Db;
  cfg: Config;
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
    const name = `avatar-${randomBytes(8).toString("hex")}.jpg`;
    await writeFile(join(deps.cfg.uploadDir, name), Buffer.from(await res.arrayBuffer()));
    await deps.db.user.update({ where: { id: user.id }, data: { avatarUrl: `/uploads/${name}` } });
  } catch (e) {
    deps.log("avatar fetch failed", e);
  }
}

export function createBot(deps: BotDeps): Bot {
  const { db, cfg, emit } = deps;
  const bot = new Bot(cfg.telegram.token);

  /** Жавоб ёзишни кутаётган фойдаланувчилар: telegramId -> offerId */
  const awaitingReply = new Map<number, string>();

  async function currentUser(ctx: Context): Promise<User | null> {
    if (!ctx.from) return null;
    return db.user.findUnique({ where: { telegramId: BigInt(ctx.from.id) } });
  }

  function siteKeyboard(path = "/"): InlineKeyboard | undefined {
    const url = publicUrl(cfg.publicWebUrl, path);
    return url ? new InlineKeyboard().url("🌐 Сайтни очиш", url) : undefined;
  }

  bot.command("start", async (ctx) => {
    if (!ctx.from || ctx.chat.type !== "private") return;
    const { user } = await upsertTelegramUser(db, ctx.from);
    void fetchAvatar(bot, deps, user, ctx.from.id);
    const payload = ctx.match?.trim() ?? "";

    if (payload.startsWith("login_")) {
      const r = await confirmLogin(db, payload.slice("login_".length), user.id);
      const text =
        r === "ok"
          ? `✅ <b>Муваффақиятли кирдингиз!</b>\n\nСайт ёки иловага қайтинг — у ўзи очилади.\nЭнди барча таклиф ва хабарлар шу ерга келади. 🔔`
          : r === "expired"
            ? "⌛ Кириш ҳаволаси эскирган. Сайт ёки иловада «Telegram орқали кириш» тугмасини қайта босинг."
            : "⚠️ Бу кириш ҳаволаси аллақачон ишлатилган ёки нотўғри. Қайтадан уриниб кўринг.";
      await ctx.reply(text, { parse_mode: "HTML" });
      return;
    }
    await ctx.reply(WELCOME(user.name), { parse_mode: "HTML", reply_markup: siteKeyboard() });
  });

  bot.command("help", (ctx) => ctx.reply(HELP, { parse_mode: "HTML" }));

  bot.command("notify", async (ctx) => {
    const user = await currentUser(ctx);
    if (!user) return ctx.reply("Аввал /start босинг.");
    const updated = await db.user.update({ where: { id: user.id }, data: { notifyTelegram: !user.notifyTelegram } });
    await ctx.reply(updated.notifyTelegram ? "🔔 Хабарномалар ёқилди." : "🔕 Хабарномалар ўчирилди. Қайта ёқиш учун /notify.");
  });

  bot.command("offers", async (ctx) => {
    const user = await currentUser(ctx);
    if (!user) return ctx.reply("Аввал /start босинг.");
    const offers = await db.offer.findMany({
      where: { toUserId: user.id, status: "PENDING" },
      include: { fromUser: true, toUser: true, offeredItem: { include: { owner: true } }, targetItem: { include: { owner: true } } },
      orderBy: { createdAt: "desc" },
      take: 10,
    });
    if (!offers.length) return ctx.reply("📭 Ҳозирча сизга жавоб кутаётган таклиф йўқ.");
    for (const o of offers) {
      const kb = new InlineKeyboard().text("✅ Қабул", `acc:${o.id}`).text("❌ Рад", `rej:${o.id}`).text("↩️ Жавоб", `rep:${o.id}`);
      await ctx.reply(
        `🔄 ${who(o.fromUser)}: ${q(o.offeredItem.title)} ➡️ сизнинг ${q(o.targetItem.title)}${cashLine(o)}`,
        { parse_mode: "HTML", reply_markup: kb },
      );
    }
  });

  // Inline тугмалар: acc:<id>, rej:<id>, cnf:<id>, rep:<id>
  bot.callbackQuery(/^(acc|rej|cnf|rep):(.+)$/, async (ctx) => {
    const [, action, offerId] = ctx.match;
    const user = await currentUser(ctx);
    if (!user) return ctx.answerCallbackQuery({ text: "Аввал /start босинг", show_alert: true });

    if (action === "rep") {
      const o = await db.offer.findUnique({ where: { id: offerId } });
      if (!o || (o.fromUserId !== user.id && o.toUserId !== user.id)) {
        return ctx.answerCallbackQuery({ text: "Таклиф топилмади", show_alert: true });
      }
      awaitingReply.set(ctx.from.id, offerId);
      await ctx.answerCallbackQuery();
      await ctx.reply("✍️ Жавобингизни ёзинг (бекор қилиш учун /cancel):");
      return;
    }

    try {
      const fn = action === "acc" ? acceptOffer : action === "rej" ? rejectOffer : confirmTrade;
      const r = await fn(db, user.id, offerId);
      emit(r.events);
      const label =
        action === "acc" ? "✅ Қабул қилдингиз" : action === "rej" ? "❌ Рад этдингиз" : "🤝 Тасдиқладингиз";
      await ctx.answerCallbackQuery({ text: label });
      await ctx.editMessageReplyMarkup({ reply_markup: undefined }).catch(() => {});
      if (action === "acc") {
        const o = r.value;
        const contact = o.fromUser.telegramUsername ? `\n📲 Боғланиш: @${esc(o.fromUser.telegramUsername)}` : "";
        await ctx.reply(
          `🎉 Келишилди! ${q(o.targetItem.title)} ↔ ${q(o.offeredItem.title)}.\nУчрашувни келишиб олинг.${contact}`,
          { parse_mode: "HTML", reply_markup: new InlineKeyboard().text("↩️ Жавоб ёзиш", `rep:${o.id}`) },
        );
      } else if (action === "cnf") {
        await ctx.reply(
          r.value.status === "COMPLETED"
            ? "🏆 Алмашув якунланди!"
            : "👍 Тасдиғингиз қабул қилинди. Иккинчи томон тасдиқлашини кутяпмиз.",
        );
      }
    } catch (e) {
      const msg = e instanceof HttpError ? e.message : "Хатолик юз берди, кейинроқ уриниб кўринг";
      if (!(e instanceof HttpError)) deps.log("callback failed", e);
      await ctx.answerCallbackQuery({ text: msg, show_alert: true });
    }
  });

  bot.command("cancel", async (ctx) => {
    if (ctx.from) awaitingReply.delete(ctx.from.id);
    await ctx.reply("Бекор қилинди.");
  });

  // Оддий матн: агар фойдаланувчи «Жавоб ёзиш»ни босган бўлса, суҳбатга юборамиз.
  bot.on("message:text", async (ctx) => {
    const offerId = awaitingReply.get(ctx.from.id);
    if (!offerId) {
      await ctx.reply("Таклифга жавоб ёзиш учун хабар тагидаги «↩️ Жавоб ёзиш» тугмасини босинг. /help");
      return;
    }
    const user = await currentUser(ctx);
    if (!user) return;
    try {
      const r = await sendMessage(db, user.id, offerId, ctx.message.text);
      awaitingReply.delete(ctx.from.id);
      emit(r.events);
      const o = await db.offer.findUnique({ where: { id: offerId } });
      await ctx.reply(`📨 Юборилди. Ҳолат: ${o ? OFFER_STATUS_LABELS[o.status] : ""}`);
    } catch (e) {
      awaitingReply.delete(ctx.from.id);
      await ctx.reply(e instanceof HttpError ? `⚠️ ${e.message}` : "⚠️ Хабар юборилмади");
    }
  });

  bot.catch((err) => deps.log("telegram bot error", err.error));
  return bot;
}

export async function setBotCommands(bot: Bot) {
  await bot.api.setMyCommands([
    { command: "start", description: "Бошлаш" },
    { command: "offers", description: "Менга келган таклифлар" },
    { command: "notify", description: "Хабарномаларни ёқиш/ўчириш" },
    { command: "help", description: "Ёрдам" },
  ]);
}
