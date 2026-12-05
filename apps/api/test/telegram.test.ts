import { describe, expect, it } from "vitest";
import { loadConfig } from "../src/config";
import type { FullOffer } from "../src/telegram/notifier";
import { TelegramNotifier, publicUrl } from "../src/telegram/telegram-notifier";

const cfg = loadConfig({
  JWT_SECRET: "x".repeat(32),
  PUBLIC_WEB_URL: "https://obmen.uz",
  PUBLIC_API_URL: "https://api.obmen.uz",
});

const user = (id: string, name: string, tg: number | null, username: string | null = null, lang = "uz") => ({
  id,
  name,
  telegramId: tg === null ? null : BigInt(tg),
  telegramUsername: username,
  googleId: null,
  email: null,
  emailVerified: false,
  passwordHash: null,
  isBlocked: false,
  blockedAt: null,
  phone: null,
  city: null,
  bio: null,
  avatarUrl: null,
  notifyTelegram: true,
  lang,
  createdAt: new Date(),
  updatedAt: new Date(),
});

const item = (id: string, title: string, owner: ReturnType<typeof user>) => ({
  id,
  title,
  description: "",
  category: "other",
  city: "Андижон",
  wants: null,
  photos: ["/uploads/p.jpg"],
  status: "ACTIVE" as const,
  views: 0,
  ownerId: owner.id,
  owner,
  createdAt: new Date(),
  updatedAt: new Date(),
});

function offer(langA = "uz", langB = "uz"): FullOffer {
  const a = user("a", "Ali <b>", 1, "ali", langA);
  const b = user("b", "Bobur", 2, null, langB);
  return {
    id: "o1",
    targetItemId: "t",
    offeredItemId: "f",
    fromUserId: "b",
    toUserId: "a",
    cashTopUp: 50000,
    message: "Салом",
    status: "PENDING",
    fromConfirmed: false,
    toConfirmed: false,
    createdAt: new Date(),
    updatedAt: new Date(),
    fromUser: b,
    toUser: a,
    targetItem: item("t", "Скрепка", a),
    offeredItem: item("f", "Ручка", b),
  };
}

describe("Telegram хабарлари", () => {
  it("localhost манзилли тугма яратилмайди", () => {
    expect(publicUrl("http://localhost:3000", "/x")).toBeNull();
    expect(publicUrl("https://obmen.uz", "/x")).toBe("https://obmen.uz/x");
  });

  it("янги таклиф эгасига қабул/рад тугмалари билан боради", () => {
    const n = new TelegramNotifier({} as never, cfg);
    const [out] = n.build({ type: "offer_new", offer: offer() });
    expect(out.to.id).toBe("a");
    expect(out.text).toContain("Янги таклиф");
    expect(out.text).toContain("«Ручка»");
    expect(out.text).toContain("50 000 сўм");
    expect(out.photo).toBe("https://api.obmen.uz/uploads/p.jpg");
    const buttons = out.keyboard!.inline_keyboard.flat();
    expect(buttons.map((b) => ("callback_data" in b ? b.callback_data : "url" in b ? b.url : null))).toEqual([
      "acc:o1",
      "rej:o1",
      "rep:o1",
      "https://obmen.uz/offers/o1",
    ]);
  });

  it("HTML белгилари экранланади ва хабар иккинчи томонга кетади", () => {
    const n = new TelegramNotifier({} as never, cfg);
    const o = offer();
    const [out] = n.build({
      type: "message",
      offer: o,
      message: { id: "m", offerId: "o1", senderId: "a", text: "<script>", createdAt: new Date() },
    });
    expect(out.to.id).toBe("b");
    expect(out.text).toContain("Ali &lt;b&gt;");
    expect(out.text).toContain("&lt;script&gt;");
  });

  it("алмашув якунланганда иккала томонга хабар", () => {
    const n = new TelegramNotifier({} as never, cfg);
    const outs = n.build({ type: "trade_completed", offer: offer() });
    expect(outs.map((o) => o.to.id).sort()).toEqual(["a", "b"]);
    expect(outs.find((o) => o.to.id === "b")!.text).toContain("«Ручка» бериб, «Скрепка» олдингиз");
  });

  it("алмашувдан кейин «Баҳо қўйиш» тугмаси; баҳо қўйилганда шерикка юлдузчали хабар", () => {
    const n = new TelegramNotifier({} as never, cfg);
    const done = n.build({ type: "trade_completed", offer: offer() });
    expect(done[0].keyboard!.inline_keyboard.flat().map((b) => b.text)).toContain("⭐ Баҳо қўйиш");

    const o = offer();
    const review = { id: "r", tradeId: "t", authorId: "a", targetId: "b", rating: 4, text: "Зўр <b>одам</b>", createdAt: new Date(), updatedAt: new Date(), author: o.toUser };
    const [out] = n.build({ type: "review_new", offer: o, review });
    expect(out.to.id).toBe("b");
    expect(out.text).toContain("★★★★☆");
    expect(out.text).toContain("«Зўр &lt;b&gt;одам&lt;/b&gt;»");
  });

  it("ҳар бир қабул қилувчи хабарни ўз тилида олади", () => {
    const n = new TelegramNotifier({} as never, cfg);
    // a (эгаси) — русча, b (таклиф берувчи) — хитойча
    const [toOwner] = n.build({ type: "offer_new", offer: offer("ru", "zh") });
    expect(toOwner.text).toContain("Новое предложение");
    expect(toOwner.text).toContain("50 000 сум");
    expect(toOwner.keyboard!.inline_keyboard.flat().map((b) => b.text)).toContain("✅ Принять");

    const outs = n.build({ type: "trade_completed", offer: offer("en", "zh") });
    expect(outs.find((o) => o.to.id === "a")!.text).toContain("You gave «Скрепка» and got «Ручка»");
    expect(outs.find((o) => o.to.id === "b")!.text).toContain("你用 「Ручка」 换到了 「Скрепка」");
  });

  it("Telegram уланмаган ёки хабарномани ўчирган фойдаланувчига юборилмайди", async () => {
    const sent: unknown[] = [];
    const api = { sendMessage: async (...a: unknown[]) => sent.push(a), sendPhoto: async (...a: unknown[]) => sent.push(a) };
    const n = new TelegramNotifier(api as never, cfg);
    const o = offer();
    o.toUser.notifyTelegram = false;
    await n.send({ type: "offer_new", offer: o });
    o.toUser.notifyTelegram = true;
    o.toUser.telegramId = null;
    await n.send({ type: "offer_new", offer: o });
    expect(sent).toHaveLength(0);
    o.toUser.telegramId = BigInt(5);
    await n.send({ type: "offer_new", offer: o });
    expect(sent).toHaveLength(1);
  });

  it("паролни тиклаш ҳаволаси тугма билан, хабарномалар ўчиқ бўлса ҳам боради", async () => {
    const sent: unknown[][] = [];
    const api = { sendMessage: async (...a: unknown[]) => sent.push(a), sendPhoto: async () => {} };
    const n = new TelegramNotifier(api as never, cfg);
    const u = { ...user("a", "Ali", 5, null, "ru"), notifyTelegram: false };
    const link = "https://obmen.uz/reset-password?token=abc";
    const [out] = n.build({ type: "password_reset", user: u, link });
    expect(out.text).toContain("восстановление пароля");
    expect(JSON.stringify(out.keyboard)).toContain(link);
    await n.send({ type: "password_reset", user: u, link });
    expect(sent).toHaveLength(1);
  });

  it("ҳар бир хабар остида «Сайтга кириш» тугмаси (ўз тилида), бошқа тугмалар сақланади", async () => {
    const sent: unknown[][] = [];
    const api = { sendMessage: async (...a: unknown[]) => sent.push(a), sendPhoto: async (...a: unknown[]) => sent.push(a) };
    const n = new TelegramNotifier(api as never, cfg);
    const o = offer();
    await n.send({ type: "offer_new", offer: o });
    const markup = (sent[0][2] as { reply_markup: { inline_keyboard: { text: string; url?: string }[][] } }).reply_markup;
    const rows = markup.inline_keyboard;
    expect(rows.every((r) => r.length > 0)).toBe(true);
    expect(rows.at(-1)).toEqual([{ text: "🌐 Сайтга кириш", url: "https://obmen.uz/" }]);
    expect(rows.length).toBeGreaterThan(1);

    const ru = { ...user("r", "Рустам", 7, null, "ru") };
    sent.length = 0;
    await n.send({ type: "password_reset", user: ru, link: "https://obmen.uz/reset-password?token=x" });
    const last = (sent[0][2] as { reply_markup: { inline_keyboard: { text: string }[][] } }).reply_markup.inline_keyboard.at(-1);
    expect(last?.[0].text).toBe("🌐 Войти на сайт");

    // Локал манзилда (https эмас) тугма қўшилмайди.
    const local = new TelegramNotifier(api as never, loadConfig({ JWT_SECRET: "x".repeat(32), PUBLIC_WEB_URL: "http://localhost:3000" }));
    expect(local.withSiteButton({ to: ru, text: "x" })).toBeUndefined();
  });

  it("модерация хабарлари: эгасига, иккала томонга ва админларга", () => {
    const n = new TelegramNotifier({} as never, cfg);
    const o = offer();
    const [removed] = n.build({ type: "item_removed", item: o.targetItem });
    expect(removed.to.id).toBe(o.targetItem.owner.id);
    expect(removed.force).toBe(true);
    expect(removed.text).toContain("олиб ташланди");

    const outs = n.build({ type: "offer_moderated", offer: o });
    expect(outs.map((x) => x.to.id).sort()).toEqual([o.fromUser.id, o.toUser.id].sort());

    const admin = { ...user("adm", "Админ", 42, null, "uz") };
    const report = { id: "r1", reporterId: o.fromUser.id, targetId: o.toUser.id, itemId: o.targetItem.id, reviewId: null, reason: "FRAUD" as const, text: "<b>пул сўради</b>", status: "OPEN" as const, createdAt: new Date(), resolvedAt: null, reporter: o.fromUser, target: o.toUser, item: o.targetItem, review: null };
    const [toAdmin] = n.build({ type: "report_new", admins: [admin], report });
    expect(toAdmin.to.id).toBe("adm");
    expect(toAdmin.text).toContain("Алдов");
    expect(toAdmin.text).toContain("&lt;b&gt;пул сўради");
    expect(JSON.stringify(toAdmin.keyboard)).toContain("/admin?tab=reports");
  });
});
