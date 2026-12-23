import { describe, expect, it } from "vitest";
import { loadConfig } from "../src/config";
import type { FullOffer } from "../src/telegram/notifier";
import { createBot } from "../src/telegram/bot";
import { TelegramNotifier, addSiteRow, publicUrl } from "../src/telegram/telegram-notifier";
import { deviceOf } from "../src/lib/device";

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
  ageConfirmedAt: null,
  phone: null,
  city: null,
  bio: null,
  avatarUrl: null,
  notifyTelegram: true,
  showPhone: false,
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
  free: false,
  photos: ["/uploads/p.jpg"],
  status: "ACTIVE" as const,
  views: 0,
  approvedAt: null,
  translations: null,
  srcLang: null,
  trFails: 0,
  channelMsgId: null,
  channelState: 0,
  channelTries: 0,
  channelFmt: 2,
  alertState: 1,
  wantsAlertAt: null,
  wantsAlertCount: 0,
  kind: "swap",
  price: null,
  currency: null,
  negotiable: false,
  rentPeriod: null,
  condition: null,
  district: null,
  channelGroupId: null,
  channelThreadId: null,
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
    closeReason: null,
    fromConfirmed: false,
    toConfirmed: false,
    fromHidden: false,
    toHidden: false,
    offeredWasHidden: false,
    acceptedAt: null,
    firstConfirmedAt: null,
    reminders: 0,
    remindedAt: null,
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

  it("таклиф ўзи ёпилса — аниқ сабаб ва буюм ўзида қолгани ёзилади", () => {
    const n = new TelegramNotifier({} as never, cfg);
    const rej = (reason: "traded" | "withdrawn" | "removed") => n.build({ type: "offer_rejected", offer: offer(), auto: true, reason })[0];
    const traded = rej("traded");
    expect(traded.to.id).toBe("b");
    expect(traded.text).toContain("«Скрепка» эгаси уни бошқа одам билан алмашишга келишди");
    expect(traded.text).toContain("«Ручка» билан берган таклифингиз ёпилди");
    expect(traded.text).toContain("Буюмингиз ўзингизда");
    expect(rej("withdrawn").text).toContain("эълонни олиб қўйди");
    expect(rej("removed").text).toContain("сайтда кўринмайди");
    for (const r of ["traded", "withdrawn", "removed"] as const) expect(rej(r).text).not.toContain("ёки");

    const [inc] = n.build({ type: "offer_cancelled", offer: offer(), by: "b", auto: true, reason: "traded" });
    expect(inc.to.id).toBe("a");
    expect(inc.text).toContain("«Ручка» эгаси уни бошқа одам билан алмашишга келишди");
    expect(inc.text).toContain("«Скрепка» эълонингизга келган бу таклиф ёпилди");
  });

  it("хабарда олдиндан тўлов ёки карта сўралса — огоҳлантириш қўшилади", () => {
    const n = new TelegramNotifier({} as never, cfg);
    const msg = (text: string) =>
      n.build({ type: "message", offer: offer(), message: { id: "m", offerId: "o1", senderId: "a", text, createdAt: new Date() } })[0].text;
    expect(msg("Олдиндан пул ташланг: 8600 1234 5678 9012")).toContain("⚠️");
    expect(msg("Эртага соат 5 да учрашамиз")).not.toContain("⚠️");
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
    // Охирги қатор: «Сайтга кириш | Иловада очиш»; илова шу таклиф саҳифасида очилади.
    expect(rows.at(-1)).toEqual([
      { text: "🌐 Сайтга кириш", url: "https://obmen.uz/" },
      { text: "📱 Иловада очиш", url: `https://obmen.uz/open?to=${encodeURIComponent(`/offers/${o.id}`)}` },
    ]);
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
    expect(removed.text).toContain("админ қайта кўриб чиқади");
    expect(removed.text).not.toContain("Сабаб");
    const [why] = n.build({ type: "item_removed", item: o.targetItem, reason: "PROHIBITED" });
    expect(why.text).toContain("Сабаб: Тақиқланган буюм.");

    const outs = n.build({ type: "offer_moderated", offer: o, withdrawnIds: [o.targetItemId] });
    expect(outs.map((x) => x.to.id).sort()).toEqual([o.fromUser.id, o.toUser.id].sort());
    // Эълони олиб ташланган эгасига — ўз хабари, шеригига — «буюмингиз ўзингизда».
    expect(outs.find((x) => x.to.id === o.toUser.id)!.text).toContain("эълонингиз ҳозир сайтда кўринмайди");
    expect(outs.find((x) => x.to.id === o.fromUser.id)!.text).toContain("Буюмингиз ўзингизда");

    const admin = { ...user("adm", "Админ", 42, null, "uz") };
    const report = { id: "r1", reporterId: o.fromUser.id, targetId: o.toUser.id, itemId: o.targetItem.id, reviewId: null, reason: "FRAUD" as const, text: "<b>пул сўради</b>", status: "OPEN" as const, createdAt: new Date(), resolvedAt: null, reporter: o.fromUser, target: o.toUser, item: o.targetItem, review: null };
    const [toAdmin] = n.build({ type: "report_new", admins: [admin], report });
    expect(toAdmin.to.id).toBe("adm");
    expect(toAdmin.text).toContain("Алдов");
    expect(toAdmin.text).toContain("&lt;b&gt;пул сўради");
    expect(JSON.stringify(toAdmin.keyboard)).toContain("/admin?tab=reports");
  });
});

describe("бот жавоблари остида «Сайтга кириш»", () => {
  it("addSiteRow: қўшади, мавжуд тугмаларни сақлайди, такрорламайди", () => {
    const base = "https://obmen.uz";
    const plain = addSiteRow(undefined, base, "🌐 Сайтга кириш") as { inline_keyboard: { text: string; url?: string }[][] };
    expect(plain.inline_keyboard).toEqual([[{ text: "🌐 Сайтга кириш", url: "https://obmen.uz/" }]]);
    const withBtns = addSiteRow({ inline_keyboard: [[{ text: "A", callback_data: "a" }]] }, base, "S") as { inline_keyboard: unknown[][] };
    expect(withBtns.inline_keyboard).toHaveLength(2);
    // Бир марталик кириш ҳаволаси ёки бош саҳифа тугмаси бор бўлса — иккинчиси қўшилмайди.
    const once = { inline_keyboard: [[{ text: "Кириш", url: "https://obmen.uz/auth/tg?t=abc" }]] };
    expect(addSiteRow(once, base, "S")).toBe(once);
    const home = { inline_keyboard: [[{ text: "Сайт", url: "https://obmen.uz/" }]] };
    expect(addSiteRow(home, base, "S")).toBe(home);
    // «Иловада очиш»: хабардаги сайт саҳифаси бўлса — ўша саҳифа, бўлмаса бош саҳифа; админ ҳаволаси ҳисобга олинмайди.
    const app = (m: unknown) => (addSiteRow(m, base, "S", "A") as { inline_keyboard: { url?: string }[][] }).inline_keyboard.at(-1)?.[1]?.url;
    expect(app(undefined)).toBe("https://obmen.uz/open?to=%2F");
    expect(app({ inline_keyboard: [[{ text: "x", url: "https://obmen.uz/items/abc" }]] })).toBe("https://obmen.uz/open?to=%2Fitems%2Fabc");
    expect(app({ inline_keyboard: [[{ text: "x", url: "https://obmen.uz/admin?tab=reports" }]] })).toBe("https://obmen.uz/open?to=%2F");
    // Оддий клавиатура ва локал манзилга тегилмайди.
    const reply = { force_reply: true };
    expect(addSiteRow(reply, base, "S")).toBe(reply);
    expect(addSiteRow(undefined, "http://localhost:3000", "S")).toBeUndefined();
  });

  it("ботнинг оддий жавобига (масалан /help) тугма фойдаланувчи тилида қўшилади", async () => {
    const ru = user("r", "Рустам", 55, null, "ru");
    const db = { user: { findUnique: async () => ru } };
    const bot = createBot({ db, cfg: { ...cfg, telegram: { ...cfg.telegram, token: "1:x" } }, emit: () => {} } as never);
    bot.botInfo = { id: 1, is_bot: true, first_name: "b", username: "b_bot", can_join_groups: false, can_read_all_group_messages: false, supports_inline_queries: false, can_connect_to_business: false, has_main_web_app: false } as never;
    const calls: { method: string; payload: Record<string, unknown> }[] = [];
    bot.api.config.use(async (_prev, method, payload) => {
      calls.push({ method, payload: payload as Record<string, unknown> });
      return { ok: true, result: { message_id: 1, date: 0, chat: { id: 55, type: "private" } } } as never;
    });
    await bot.handleUpdate({
      update_id: 1,
      message: { message_id: 1, date: 0, chat: { id: 55, type: "private", first_name: "R" }, from: { id: 55, is_bot: false, first_name: "R" }, text: "/help", entities: [{ type: "bot_command", offset: 0, length: 5 }] },
    } as never);
    const sent = calls.find((c) => c.method === "sendMessage");
    const rows = (sent?.payload.reply_markup as { inline_keyboard: { text: string; url: string }[][] }).inline_keyboard;
    expect(rows.at(-1)).toEqual([
      { text: "🌐 Войти на сайт", url: "https://obmen.uz/" },
      { text: "📱 Открыть в приложении", url: "https://obmen.uz/open?to=%2F" },
    ]);
  });
});

describe("админ кирганда хабар", () => {
  it("вақт Тошкент бўйича, қурилма экранланади, хабарномалар ўчиқ бўлса ҳам боради", () => {
    const n = new TelegramNotifier({} as never, cfg);
    const admin = { ...user("a", "Али", 77), notifyTelegram: false };
    const msgs = n.build({ type: "admin_login", user: admin, method: "google", ip: "1.2.3.4", device: "<x>", at: new Date("2026-12-06T05:30:00Z") });
    expect(msgs).toHaveLength(1);
    expect(msgs[0].force).toBe(true);
    expect(msgs[0].text).toContain("10:30");
    expect(msgs[0].text).toContain("Google");
    expect(msgs[0].text).toContain("&lt;x&gt;");
  });

  it("deviceOf: браузер ва илова", () => {
    expect(deviceOf("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36")).toBe("Windows · Chrome");
    expect(deviceOf("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1")).toBe("iPhone · Safari");
    expect(deviceOf("okhttp/4.12.0")).toBe("Almashaman app (Android)");
    expect(deviceOf(undefined)).toBe("?");
  });
});

describe("/id буйруғи админликни кўрсатади", () => {
  async function idReply(adminIds: bigint[]) {
    const u = user("a", "Али", 77);
    const db = { user: { findUnique: async () => u } };
    const c = { ...cfg, telegram: { ...cfg.telegram, token: "1:x" }, admins: { ...cfg.admins, telegramIds: adminIds } };
    const bot = createBot({ db, cfg: c, emit: () => {} } as never);
    bot.botInfo = { id: 1, is_bot: true, first_name: "b", username: "b_bot", can_join_groups: false, can_read_all_group_messages: false, supports_inline_queries: false, can_connect_to_business: false, has_main_web_app: false } as never;
    const texts: string[] = [];
    bot.api.config.use(async (_prev, method, payload) => {
      if (method === "sendMessage") texts.push((payload as { text: string }).text);
      return { ok: true, result: { message_id: 1, date: 0, chat: { id: 77, type: "private" } } } as never;
    });
    await bot.handleUpdate({
      update_id: 1,
      message: { message_id: 1, date: 0, chat: { id: 77, type: "private", first_name: "A" }, from: { id: 77, is_bot: false, first_name: "A" }, text: "/id", entities: [{ type: "bot_command", offset: 0, length: 3 }] },
    } as never);
    return texts[0];
  }

  it("рўйхатдаги ID — «Сиз админсиз», бошқаси — «админ эмас»", async () => {
    const yes = await idReply([77n]);
    expect(yes).toContain("<code>77</code>");
    expect(yes).toContain("Сиз админсиз");
    const no = await idReply([]);
    expect(no).toContain("админ эмас");
  });
});

describe("мурожаат хабарлари", () => {
  const fb = (u: ReturnType<typeof user> | null) => ({
    id: "cfeedback000000000001",
    userId: u?.id ?? null,
    user: u,
    kind: "PROBLEM" as const,
    text: "Расм <юкланмаяпти>",
    contact: u ? null : "+998901112233",
    lang: "uz",
    status: "OPEN" as const,
    reply: null,
    repliedAt: null,
    createdAt: new Date(),
  });

  it("админга: тури, кимдан, матн, алоқа ва жавоб учун #f белгиси", () => {
    const n = new TelegramNotifier({} as never, cfg);
    const admin = user("adm", "Админ", 77, null, "ru");
    const [out] = n.build({ type: "feedback_new", admins: [admin], feedback: fb(null) });
    expect(out.to.id).toBe("adm");
    expect(out.text).toContain("Новое обращение");
    expect(out.text).toContain("Расм &lt;юкланмаяпти&gt;");
    expect(out.text).toContain("+998901112233");
    expect(out.text.trim().endsWith("#fcfeedback000000000001")).toBe(true);
  });

  it("фойдаланувчига жавоб унинг тилида", () => {
    const n = new TelegramNotifier({} as never, cfg);
    const u = user("u", "Ali", 5, null, "en");
    const [out] = n.build({ type: "feedback_reply", user: u, feedback: { ...fb(u), reply: "Fixed <now>" } });
    expect(out.text).toContain("Reply from the admin");
    expect(out.text).toContain("Fixed &lt;now&gt;");
  });
});
