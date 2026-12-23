import type { Api, InlineKeyboard as KB } from "grammy";
import { InlineKeyboard } from "grammy";
import type { User } from "@prisma/client";
import { AUTO_COMPLETE_DAYS, categoryLabel, formatPrice, isPricedKind, isRisky, kindLabel, placeLabel, searchLabel, tashkentDay, type Lang, type TKey } from "@obmen/shared";
import type { Config } from "../config";
import { absUrl } from "../lib/serialize";
import type { FullOffer, Notifier, NotifyEvent } from "./notifier";
import { cashLine, esc, offeredQ, q, tFor, who } from "./texts";

/** Telegram localhost/http манзилли тугмаларни қабул қилмайди. */
export function publicUrl(base: string, path: string): string | null {
  if (!/^https:\/\//.test(base) || /localhost|127\.0\.0\.1/.test(base)) return null;
  return `${base}${path}`;
}

type Markup = { inline_keyboard?: { url?: string }[][] } & Record<string, unknown>;

/**
 * Хабар тугмалари остига «🌐 Сайтга кириш | 📱 Иловада очиш» қаторини қўшади.
 * «Иловада очиш» сайтдаги /open саҳифасига олиб боради: Android'да илова хабардаги саҳифада
 * (таклиф, буюм...) очилади, илова бўлмаса — юклаб олиш саҳифаси.
 * Қўшилмайди: сайт манзили маҳаллий бўлса, хабарда оддий клавиатура бўлса (keyboard, force_reply)
 * ёки сайтга кириш тугмаси аллақачон бор бўлса (бош саҳифа ёки бир марталик /auth/tg ҳаволаси).
 */
export function addSiteRow<M>(markup: M | undefined, base: string, label: string, appLabel?: string): M | InlineKeyboard | undefined {
  const home = publicUrl(base, "/");
  if (!home) return markup;
  const m = markup as Markup | undefined;
  if (m && !m.inline_keyboard && Object.keys(m).length > 0) return markup;
  const rows = (m?.inline_keyboard ?? []).filter((r) => r.length > 0);
  const hasSite = rows.some((r) => r.some((b) => b.url === home || b.url?.startsWith(`${base}/auth/tg`)));
  if (hasSite) return markup;
  const row = [InlineKeyboard.url(label, home)];
  if (appLabel) {
    // Хабардаги биринчи сайт ҳаволаси (масалан, /offers/…) иловада ҳам шу саҳифани очади.
    const page = rows.flat().find((b) => b.url?.startsWith(`${base}/`) && !b.url.startsWith(`${base}/admin`))?.url;
    const to = page ? page.slice(base.length) : "/";
    row.push(InlineKeyboard.url(appLabel, `${base}/open?to=${encodeURIComponent(to)}`));
  }
  return new InlineKeyboard([...(rows as InlineKeyboard["inline_keyboard"]), row]);
}

interface Outgoing {
  to: User;
  text: string;
  keyboard?: KB;
  photo?: string | null;
  /** Хабарномалар ўчиқ бўлса ҳам юбориш (масалан, паролни тиклаш). */
  force?: boolean;
  /** «Иловада очиш» тугмасисиз (масалан, иловани янгилаш хабарида эски илова керак эмас). */
  noApp?: boolean;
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
    if (!item) return null;
    const url = absUrl(this.cfg.publicApiUrl, item.photos[0] ?? null);
    return url && /^https:\/\//.test(url) && !/localhost/.test(url) ? url : null;
  }

  /** Ҳар бир хабар остида — «🌐 Сайтга кириш» (сайт бош саҳифаси). */
  withSiteButton(out: Outgoing): KB | undefined {
    const { t } = tFor(out.to);
    return addSiteRow(out.keyboard, this.cfg.publicWebUrl, t("bot.btnSite"), out.noApp ? undefined : t("bot.btnApp"));
  }

  /** Ҳар бир хабар қабул қилувчининг ўз тилида ясалади. */
  build(ev: NotifyEvent): Outgoing[] {
    if (ev.type === "password_reset") {
      const { t } = tFor(ev.user);
      const url = publicUrl(this.cfg.publicWebUrl, ev.link.slice(this.cfg.publicWebUrl.length));
      const kb = url ? new InlineKeyboard().url(t("bot.btnResetPassword"), url) : undefined;
      return [{ to: ev.user, force: true, keyboard: kb, text: t("bot.passwordReset") + (url ? "" : `\n${esc(ev.link)}`) }];
    }
    if (ev.type === "app_release") {
      const { t } = tFor(ev.user);
      const kb = new InlineKeyboard();
      this.link(kb, t("bot.btnDownload"), "/download");
      return [{ to: ev.user, noApp: true, keyboard: kb, text: t("bot.appRelease", { version: esc(ev.version) }) }];
    }
    if (ev.type === "admin_login") {
      const { t } = tFor(ev.user);
      const time = ev.at.toLocaleString("ru-RU", { timeZone: "Asia/Tashkent", dateStyle: "short", timeStyle: "short" });
      const text = t("bot.adminLogin", { time, method: t(`bot.via.${ev.method}` as TKey), device: esc(ev.device), ip: esc(ev.ip) });
      return [{ to: ev.user, force: true, text }];
    }
    if (ev.type === "item_removed") {
      const { t, lang } = tFor(ev.item.owner);
      const kb = new InlineKeyboard();
      this.link(kb, t("bot.btnTerms"), "/terms");
      // «Бошқа» сабаби ҳеч нарса демайди — ёзилмайди.
      const why = ev.reason && ev.reason !== "OTHER" ? ` ${t("bot.itemRemovedReason", { reason: t(`report.reason.${ev.reason}` as TKey) })}` : "";
      const text = `${t("bot.itemRemoved", { title: q(ev.item.title, lang) })}${why}\n\n${t("bot.itemRemovedAppeal")}`;
      return [{ to: ev.item.owner, force: true, keyboard: kb, text }];
    }
    if (ev.type === "channel_comment") {
      const { t, lang } = tFor(ev.item.owner);
      const kb = new InlineKeyboard();
      if (ev.url) kb.url(t("bot.btnReplyComment"), ev.url);
      this.link(kb, t("bot.btnDetails"), `/items/${ev.item.id}`);
      const text = t("bot.channelComment", { title: q(ev.item.title, lang), author: esc(ev.author), text: esc(ev.text) });
      return [{ to: ev.item.owner, keyboard: kb, text }];
    }
    if (ev.type === "search_match") {
      const { t, lang } = tFor(ev.user);
      const it = ev.item;
      const kb = new InlineKeyboard();
      this.link(kb, t("bot.btnDetails"), `/items/${it.id}`);
      this.link(kb, t("bot.btnMySearches"), "/searches");
      const label = searchLabel(ev.search, lang);
      const lines = [
        t("bot.searchMatch", { search: esc(label) }),
        "",
        `${it.free ? `${esc(t("free.badge"))} · ` : ""}<b>${esc(it.title)}</b>`,
        ...priceLine(it, lang),
        `📍 ${esc(placeLabel(it.city, it.district, lang))} · ${esc(categoryLabel(it.category, lang))}`,
      ];
      const url = absUrl(this.cfg.publicApiUrl, it.photos[0] ?? null);
      const photo = url && /^https:\/\//.test(url) && !/localhost/.test(url) ? url : null;
      return [{ to: ev.user, keyboard: kb, photo, text: lines.join("\n") }];
    }
    if (ev.type === "wants_match") {
      const { t, lang } = tFor(ev.user);
      const it = ev.item;
      const kb = new InlineKeyboard();
      this.link(kb, t("bot.btnDetails"), `/items/${it.id}`);
      const cut = (x: string, n: number) => (x.length > n ? `${x.slice(0, n - 1)}…` : x);
      const lines = [
        t("bot.wantsMatch", { mine: esc(cut(ev.mine.title, 60)), wants: esc(cut(ev.mine.wants ?? "", 80)) }),
        "",
        `${it.free ? `${esc(t("free.badge"))} · ` : ""}<b>${esc(it.title)}</b>`,
        ...priceLine(it, lang),
        `📍 ${esc(placeLabel(it.city, it.district, lang))} · ${esc(categoryLabel(it.category, lang))}`,
      ];
      const url = absUrl(this.cfg.publicApiUrl, it.photos[0] ?? null);
      const photo = url && /^https:\/\//.test(url) && !/localhost/.test(url) ? url : null;
      return [{ to: ev.user, keyboard: kb, photo, text: lines.join("\n") }];
    }
    if (ev.type === "item_pending" || ev.type === "item_approved") {
      const { t, lang } = tFor(ev.item.owner);
      const kb = new InlineKeyboard();
      this.link(kb, t("bot.btnDetails"), `/items/${ev.item.id}`);
      const key = ev.type === "item_pending" ? "bot.itemPending" : "bot.itemApproved";
      return [{ to: ev.item.owner, force: true, keyboard: kb, text: t(key, { title: q(ev.item.title, lang) }) }];
    }
    if (ev.type === "feedback_new") {
      const f = ev.feedback;
      return ev.admins.map((admin) => {
        const { t } = tFor(admin);
        const kb = new InlineKeyboard();
        this.link(kb, t("bot.btnAdmin"), "/admin?tab=feedback");
        return {
          to: admin,
          force: true,
          keyboard: kb,
          text: t("bot.feedbackNew", {
            kind: t(`feedback.kind.${f.kind}` as TKey),
            from: f.user ? who(f.user) : t("admin.anonymous"),
            text: esc(f.text),
            contact: f.contact ? t("bot.feedbackContact", { contact: esc(f.contact) }) : "",
            id: f.id,
          }),
        };
      });
    }
    if (ev.type === "feedback_reply") {
      const { t } = tFor(ev.user);
      const question = ev.feedback.text.length > 200 ? `${ev.feedback.text.slice(0, 200)}…` : ev.feedback.text;
      return [{ to: ev.user, force: true, text: t("bot.feedbackReply", { question: esc(question), text: esc(ev.feedback.reply ?? "") }) }];
    }
    if (ev.type === "report_new") {
      const r = ev.report;
      return ev.admins.map((admin) => {
        const { t, lang } = tFor(admin);
        const what = r.item
          ? t("bot.reportItem", { title: q(r.item.title, lang) })
          : r.review
            ? t("bot.reportReview", { text: esc((r.review.text ?? "★".repeat(r.review.rating)).slice(0, 200)) })
            : t("bot.reportUser");
        const kb = new InlineKeyboard();
        this.link(kb, t("bot.btnAdmin"), "/admin?tab=reports");
        return {
          to: admin,
          force: true,
          keyboard: kb,
          text:
            t("bot.reportNew", { reason: t(`report.reason.${r.reason}` as TKey), reporter: r.reporter ? who(r.reporter) : "🤖 AI", target: who(r.target) }) +
            "\n" +
            what +
            (r.text ? `\n💬 <i>${esc(r.text)}</i>` : ""),
        };
      });
    }
    const o = ev.offer;
    const offerPath = `/offers/${o.id}`;
    if (ev.type === "offer_moderated") {
      const left = ev.leftUserId;
      return [o.fromUser, o.toUser]
        .filter((u) => u.id !== left)
        .map((u) => {
          const { t, lang } = tFor(u);
          // Кимнинг буюми олиб ташланган бўлса — ўзига «эълонингиз кўринмайди», шеригига «буюмингиз ўзингизда».
          const own = u.id === o.fromUserId ? o.offeredItemId : o.targetItemId;
          const key = left ? "bot.tradePartnerLeft" : own && ev.withdrawnIds?.includes(own) ? "bot.tradeModeratedOwn" : "bot.tradeModerated";
          return { to: u, text: t(key, { offered: offeredQ(o, lang), target: q(o.targetItem.title, lang) }) };
        });
    }
    switch (ev.type) {
      case "offer_new": {
        const { t, lang } = tFor(o.toUser);
        // Сотув ва ижарада «қабул қилиш» йўқ: фақат жавоб ёзиш (OLX'даги каби суҳбат).
        const priced = !o.offeredItem && isPricedKind(o.targetItem.kind);
        const kb = priced
          ? new InlineKeyboard().text(t("bot.btnReply"), `rep:${o.id}`)
          : new InlineKeyboard()
              .text(t("bot.btnAccept"), `acc:${o.id}`)
              .text(t("bot.btnReject"), `rej:${o.id}`)
              .row()
              .text(t("bot.btnReply"), `rep:${o.id}`);
        this.link(kb, t("bot.btnDetails"), offerPath);
        const msg = o.message ? `\n💬 <i>${esc(o.message)}</i>${isRisky(o.message) ? `\n\n${esc(t("chat.riskWarning"))}` : ""}` : "";
        return [
          {
            to: o.toUser,
            photo: this.photo(o, o.offeredItem ? "offered" : "target"),
            keyboard: kb,
            text:
              (o.offeredItem
                ? t("bot.newOffer", { from: who(o.fromUser), target: q(o.targetItem.title, lang), offered: offeredQ(o, lang) })
                : priced
                  ? t(o.targetItem.kind === "rent" ? "bot.rentRequest" : "bot.saleRequest", { from: who(o.fromUser), target: q(o.targetItem.title, lang) })
                  : t("bot.freeRequest", { from: who(o.fromUser), target: q(o.targetItem.title, lang) })) +
              cashLine(o, lang) +
              msg,
          },
        ];
      }
      case "offer_accepted": {
        const { t, lang } = tFor(o.fromUser);
        const kb = new InlineKeyboard().text(t("bot.btnReply"), `rep:${o.id}`);
        this.link(kb, t("bot.btnOpenTrade"), offerPath);
        const contact = o.toUser.telegramUsername ? "\n" + t("bot.contact", { username: esc(o.toUser.telegramUsername) }) : "";
        return [
          {
            to: o.fromUser,
            photo: this.photo(o, "target"),
            keyboard: kb,
            text:
              (o.offeredItem
                ? t("bot.accepted", { to: who(o.toUser), offered: offeredQ(o, lang), target: q(o.targetItem.title, lang) })
                : t("bot.freeAccepted", { to: who(o.toUser), target: q(o.targetItem.title, lang) })) +
              cashLine(o, lang) +
              "\n\n" +
              t("bot.acceptedTail") +
              contact +
              "\n\n" +
              t("safety.meet"),
          },
        ];
      }
      case "offer_rejected": {
        const { t, lang } = tFor(o.fromUser);
        const params = { to: who(o.toUser), target: q(o.targetItem.title, lang), offered: offeredQ(o, lang) };
        if (ev.auto) {
          // Тизим ўзи ёпди: аниқ сабаб ва буюм ўзида қолгани ёзилади (қўрқитмасин).
          const why = t(`bot.why.${ev.reason ?? "withdrawn"}` as TKey, { name: params.target });
          const tail = o.offeredItem ? t("bot.closedOffer", { offered: params.offered }) : t("bot.closedRequest");
          return [{ to: o.fromUser, text: `${why}\n\n${tail}` }];
        }
        const key = o.offeredItem ? "bot.rejected" : isPricedKind(o.targetItem.kind) ? "bot.saleRejected" : "bot.freeRejected";
        return [{ to: o.fromUser, text: t(key, params) }];
      }
      case "offer_cancelled": {
        if (ev.auto) {
          const { t, lang } = tFor(o.toUser);
          const why = t(`bot.why.${ev.reason ?? "withdrawn"}` as TKey, { name: offeredQ(o, lang) });
          return [{ to: o.toUser, text: `${why}\n\n${t("bot.closedIncoming", { target: q(o.targetItem.title, lang) })}` }];
        }
        const other = ev.by === o.fromUserId ? o.toUser : o.fromUser;
        const actor = ev.by === o.fromUserId ? o.fromUser : o.toUser;
        const { t, lang } = tFor(other);
        return [
          {
            to: other,
            text: t("bot.cancelledByOther", { actor: who(actor), offered: offeredQ(o, lang), target: q(o.targetItem.title, lang) }),
          },
        ];
      }
      case "offer_confirmed_by_one": {
        const other = ev.by === o.fromUserId ? o.toUser : o.fromUser;
        const actor = ev.by === o.fromUserId ? o.fromUser : o.toUser;
        const { t, lang } = tFor(other);
        const kb = new InlineKeyboard().text(t("bot.btnYesDone"), `cnf:${o.id}`);
        this.link(kb, t("bot.btnOpenTrade"), offerPath);
        const deadline = o.firstConfirmedAt ? new Date(o.firstConfirmedAt.getTime() + AUTO_COMPLETE_DAYS * 86_400_000) : null;
        const text = t("bot.confirmedByOne", { actor: who(actor), offered: offeredQ(o, lang), target: q(o.targetItem.title, lang) });
        return [{ to: other, keyboard: kb, text: deadline ? `${text}\n\n${t("bot.autoCompleteNote", { date: tashkentDay(deadline) })}` : text }];
      }
      case "trade_reminder": {
        const { t, lang } = tFor(ev.to);
        const kb = new InlineKeyboard().text(t("bot.btnYesDone"), `cnf:${o.id}`);
        this.link(kb, t("bot.btnOpenTrade"), offerPath);
        const offered = offeredQ(o, lang);
        const target = q(o.targetItem.title, lang);
        if (ev.mode === "idle") {
          const partner = ev.to.id === o.fromUserId ? o.toUser : o.fromUser;
          return [{ to: ev.to, keyboard: kb, text: t("bot.idleReminder", { partner: who(partner), offered, target }) }];
        }
        const actor = ev.to.id === o.fromUserId ? o.toUser : o.fromUser;
        const text = t("bot.confirmReminder", { actor: who(actor), offered, target });
        return [{ to: ev.to, keyboard: kb, text: ev.deadline ? `${text}\n\n${t("bot.autoCompleteNote", { date: tashkentDay(ev.deadline) })}` : text }];
      }
      case "trade_completed": {
        const make = (me: User, gave: string | null, got: string | null): Outgoing => {
          const { t, lang } = tFor(me);
          const kb = new InlineKeyboard();
          this.link(kb, t("bot.btnRate"), offerPath);
          let text: string;
          if (gave === null) text = t("bot.freeGot", { got: q(got!, lang) });
          else if (got === null) text = t("bot.freeGave", { gave: q(gave, lang) });
          else {
            this.link(kb, t("bot.btnMyChain"), `/users/${me.id}/chain`);
            text = t("bot.completed", { gave: q(gave, lang), got: q(got, lang) });
          }
          return { to: me, keyboard: kb, text: ev.auto ? `${t("bot.autoCompleted", { days: AUTO_COMPLETE_DAYS })}\n\n${text}` : text };
        };
        return [
          make(o.fromUser, o.offeredItem?.title ?? null, o.targetItem.title),
          make(o.toUser, o.targetItem.title, o.offeredItem?.title ?? null),
        ];
      }
      case "review_new": {
        const target = ev.review.targetId === o.fromUserId ? o.fromUser : o.toUser;
        const { t } = tFor(target);
        const kb = new InlineKeyboard();
        this.link(kb, t("bot.btnMyProfile"), `/users/${target.id}`);
        const stars = "★".repeat(ev.review.rating) + "☆".repeat(5 - ev.review.rating);
        const text = ev.review.text ? `\n\n«${esc(ev.review.text)}»` : "";
        return [{ to: target, keyboard: kb, text: t("bot.reviewNew", { author: esc(ev.review.author.name), stars, text }) }];
      }
      case "message": {
        const sender = ev.message.senderId === o.fromUserId ? o.fromUser : o.toUser;
        const other = ev.message.senderId === o.fromUserId ? o.toUser : o.fromUser;
        const { t, lang } = tFor(other);
        const kb = new InlineKeyboard().text(t("bot.btnReply"), `rep:${o.id}`);
        this.link(kb, t("bot.btnOpenChat"), offerPath);
        return [
          {
            to: other,
            keyboard: kb,
            text: t("bot.message", {
              sender: esc(sender.name),
              offered: offeredQ(o, lang),
              target: q(o.targetItem.title, lang),
              text: esc(ev.message.text),
            }) + (isRisky(ev.message.text) ? `\n\n${esc(t("chat.riskWarning"))}` : ""),
          },
        ];
      }
    }
  }

  async send(ev: NotifyEvent): Promise<void> {
    for (const out of this.build(ev)) {
      if (!out.to.telegramId || (!out.to.notifyTelegram && !out.force)) continue;
      const chatId = Number(out.to.telegramId);
      const extra = { parse_mode: "HTML" as const, reply_markup: this.withSiteButton(out) };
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

/** Сотув ва ижара эълонининг нархи: «💰 Сотилади · 1 500 000 сўм». Бошқа турларда бўш. */
function priceLine(it: { kind: string; price: bigint | null; currency: string | null; negotiable: boolean; rentPeriod: string | null }, lang: Lang): string[] {
  const p = formatPrice({ ...it, price: it.price === null ? null : Number(it.price) }, lang);
  return p ? [`${esc(kindLabel(it.kind, lang))} · <b>${esc(p)}</b>`] : [];
}
