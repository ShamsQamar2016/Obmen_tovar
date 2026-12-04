import type { Api, InlineKeyboard as KB } from "grammy";
import { InlineKeyboard } from "grammy";
import type { User } from "@prisma/client";
import type { Config } from "../config";
import { absUrl } from "../lib/serialize";
import type { FullOffer, Notifier, NotifyEvent } from "./notifier";
import { cashLine, esc, q, who } from "./texts";

/** Telegram localhost/http манзилли тугмаларни қабул қилмайди. */
export function publicUrl(base: string, path: string): string | null {
  if (!/^https:\/\//.test(base) || /localhost|127\.0\.0\.1/.test(base)) return null;
  return `${base}${path}`;
}

interface Outgoing {
  to: User;
  text: string;
  keyboard?: KB;
  photo?: string | null;
}

export class TelegramNotifier implements Notifier {
  constructor(
    private api: Api,
    private cfg: Config,
  ) {}

  private link(kb: KB, label: string, path: string) {
    const url = publicUrl(this.cfg.publicWebUrl, path);
    if (url) kb.row().url(label, url);
    return kb;
  }

  private photo(o: FullOffer, which: "offered" | "target"): string | null {
    const item = which === "offered" ? o.offeredItem : o.targetItem;
    const url = absUrl(this.cfg.publicApiUrl, item.photos[0] ?? null);
    return url && /^https:\/\//.test(url) && !/localhost/.test(url) ? url : null;
  }

  build(ev: NotifyEvent): Outgoing[] {
    const o = ev.offer;
    const offerPath = `/offers/${o.id}`;
    switch (ev.type) {
      case "offer_new": {
        const kb = new InlineKeyboard()
          .text("✅ Қабул қилиш", `acc:${o.id}`)
          .text("❌ Рад этиш", `rej:${o.id}`)
          .row()
          .text("↩️ Жавоб ёзиш", `rep:${o.id}`);
        this.link(kb, "🔎 Батафсил кўриш", offerPath);
        const msg = o.message ? `\n💬 <i>${esc(o.message)}</i>` : "";
        return [
          {
            to: o.toUser,
            photo: this.photo(o, "offered"),
            keyboard: kb,
            text:
              `🔄 <b>Янги таклиф!</b>\n\n` +
              `${who(o.fromUser)} сизнинг ${q(o.targetItem.title)} буюмингиз эвазига ` +
              `ўзининг ${q(o.offeredItem.title)} буюмини таклиф қилмоқда.` +
              cashLine(o) +
              msg,
          },
        ];
      }
      case "offer_accepted": {
        const kb = new InlineKeyboard().text("↩️ Жавоб ёзиш", `rep:${o.id}`);
        this.link(kb, "🔎 Алмашувни очиш", offerPath);
        const contact = o.toUser.telegramUsername ? `\n📲 Боғланиш: @${esc(o.toUser.telegramUsername)}` : "";
        return [
          {
            to: o.fromUser,
            photo: this.photo(o, "target"),
            keyboard: kb,
            text:
              `🎉 <b>Таклифингиз қабул қилинди!</b>\n\n` +
              `${who(o.toUser)} сизнинг ${q(o.offeredItem.title)} буюмингизни ${q(o.targetItem.title)}га алмашишга рози.` +
              cashLine(o) +
              `\n\nУчрашув вақти ва жойини келишиб олинг. Алмашгандан кейин «Алмашув бўлди» деб тасдиқлашни унутманг.` +
              contact,
          },
        ];
      }
      case "offer_rejected":
        return [
          {
            to: o.fromUser,
            text: ev.auto
              ? `ℹ️ ${q(o.targetItem.title)} буюми бошқа алмашувга кетди ёки олиб қўйилди, шунинг учун сизнинг ${q(o.offeredItem.title)} билан берган таклифингиз ёпилди.`
              : `😕 ${who(o.toUser)} ${q(o.targetItem.title)} учун берган таклифингизни рад этди.\n\nХафа бўлманг — бошқа буюмларга таклиф беринг!`,
          },
        ];
      case "offer_cancelled": {
        const other = ev.by === o.fromUserId ? o.toUser : o.fromUser;
        const actor = ev.by === o.fromUserId ? o.fromUser : o.toUser;
        if (ev.auto) {
          return [
            {
              to: o.toUser,
              text: `ℹ️ ${q(o.offeredItem.title)} бошқа алмашувга кетди, шунинг учун у сизнинг ${q(o.targetItem.title)} учун берилган таклифдан чиқарилди.`,
            },
          ];
        }
        return [
          {
            to: other,
            text: `🚫 ${who(actor)} ${q(o.offeredItem.title)} ↔ ${q(o.targetItem.title)} алмашувини бекор қилди.`,
          },
        ];
      }
      case "offer_confirmed_by_one": {
        const other = ev.by === o.fromUserId ? o.toUser : o.fromUser;
        const actor = ev.by === o.fromUserId ? o.fromUser : o.toUser;
        const kb = new InlineKeyboard().text("✅ Ҳа, алмашув бўлди", `cnf:${o.id}`);
        this.link(kb, "🔎 Алмашувни очиш", offerPath);
        return [
          {
            to: other,
            keyboard: kb,
            text: `🤝 ${who(actor)} ${q(o.offeredItem.title)} ↔ ${q(o.targetItem.title)} алмашуви бўлганини тасдиқлади.\n\nСиз ҳам буюмни олган бўлсангиз, тасдиқланг.`,
          },
        ];
      }
      case "trade_completed": {
        const make = (me: User, gave: string, got: string): Outgoing => {
          const kb = new InlineKeyboard();
          this.link(kb, "📎 Менинг занжирим", `/users/${me.id}/chain`);
          return {
            to: me,
            keyboard: kb,
            text:
              `🏆 <b>Алмашув якунланди!</b>\n\nСиз ${q(gave)} бериб, ${q(got)} олдингиз.\n\n` +
              `Энди янги буюмингизни яна алмаштиришингиз мумкин — занжирингизни давом эттиринг! 📎➡️🏠`,
          };
        };
        return [
          make(o.fromUser, o.offeredItem.title, o.targetItem.title),
          make(o.toUser, o.targetItem.title, o.offeredItem.title),
        ];
      }
      case "message": {
        const sender = ev.message.senderId === o.fromUserId ? o.fromUser : o.toUser;
        const other = ev.message.senderId === o.fromUserId ? o.toUser : o.fromUser;
        const kb = new InlineKeyboard().text("↩️ Жавоб ёзиш", `rep:${o.id}`);
        this.link(kb, "💬 Суҳбатни очиш", offerPath);
        return [
          {
            to: other,
            keyboard: kb,
            text: `💬 <b>${esc(sender.name)}</b> (${q(o.offeredItem.title)} ↔ ${q(o.targetItem.title)}):\n\n${esc(ev.message.text)}`,
          },
        ];
      }
    }
  }

  async send(ev: NotifyEvent): Promise<void> {
    for (const out of this.build(ev)) {
      if (!out.to.telegramId || !out.to.notifyTelegram) continue;
      const chatId = Number(out.to.telegramId);
      const extra = { parse_mode: "HTML" as const, reply_markup: out.keyboard };
      if (out.photo) {
        try {
          await this.api.sendPhoto(chatId, out.photo, { caption: out.text, ...extra });
          continue;
        } catch {
          /* расм юборилмаса, матн юборамиз */
        }
      }
      await this.api.sendMessage(chatId, out.text, { ...extra, link_preview_options: { is_disabled: true } });
    }
  }
}
