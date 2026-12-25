import sharp from "sharp";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { parseChannel } from "../src/config";
import { ChannelComments, ChannelInbox, ChannelPublisher, channelCaption, type ChannelApi } from "../src/services/channel";
import { TelegramNotifier } from "../src/telegram/telegram-notifier";
import { setupTestApp } from "./helpers";

let t: Awaited<ReturnType<typeof setupTestApp>>;
const CH = { id: -1001234567890, type: "channel", username: "almashaman" };

beforeAll(async () => {
  t = await setupTestApp({ env: { TELEGRAM_CHANNEL: "@almashaman" } });
});
afterAll(async () => {
  await t.app.close();
  await t.db.$disconnect();
});
beforeEach(async () => {
  await t.reset();
  await t.db.channelPost.deleteMany();
});

describe("TELEGRAM_CHANNEL созламаси", () => {
  it("турли ёзилишини тушунади", () => {
    expect(parseChannel("@almashaman", undefined)).toEqual({ username: "almashaman", id: null, autopost: true });
    expect(parseChannel("https://t.me/almashaman/", "false")).toEqual({ username: "almashaman", id: null, autopost: false });
    expect(parseChannel("-1001234567890", "")).toEqual({ username: null, id: "-1001234567890", autopost: true });
    expect(parseChannel("", undefined)).toBeNull();
    expect(parseChannel("bad name!", undefined)).toBeNull();
  });
});

describe("канал постлари («Янгиликлар»)", () => {
  async function inbox() {
    const img = await sharp({ create: { width: 50, height: 50, channels: 3, background: "#f00" } }).png().toBuffer();
    return new ChannelInbox({ db: t.db, cfg: t.cfg, storage: t.ctx.storage, download: async () => img });
  }
  const photo = [{ file_id: "a", width: 50, height: 50 }];

  it("матнли ва альбом постларни сақлайди, таҳрирни қабул қилади, бегона каналга эътибор бермайди", async () => {
    const box = await inbox();
    await box.handle({ message_id: 1, date: 1_800_000_000, chat: CH, text: "Салом! https://almashaman.uz", entities: [{ type: "url", offset: 7, length: 21 }] }, false);
    // Альбом: 2 та расм, изоҳ иккинчисида.
    await Promise.all([
      box.handle({ message_id: 2, date: 1_800_000_100, chat: CH, media_group_id: "g1", photo }, false),
      box.handle({ message_id: 3, date: 1_800_000_100, chat: CH, media_group_id: "g1", photo, caption: "Янги имкониятлар" }, false),
    ]);
    await box.handle({ message_id: 9, date: 1_800_000_200, chat: { id: -100999, type: "channel", username: "other" }, text: "бегона" }, false);
    await box.handle({ message_id: 3, date: 1_800_000_100, edit_date: 1_800_000_300, chat: CH, media_group_id: "g1", photo, caption: "Янги имкониятлар (тузатилди)" }, true);
    // Хизмат хабари (матнсиз ва расмсиз) сақланмайди.
    await box.handle({ message_id: 4, date: 1_800_000_400, chat: CH }, false);

    const r = await t.app.inject({ method: "GET", url: "/channel/posts" });
    const body = r.json();
    expect(body.channel).toEqual({ username: "almashaman", url: "https://t.me/almashaman" });
    expect(body.items).toHaveLength(2);
    const [album, first] = body.items;
    expect(album.photos).toHaveLength(2);
    expect(album.text).toBe("Янги имкониятлар (тузатилди)");
    expect(album.editedAt).not.toBeNull();
    expect(album.url).toBe("https://t.me/almashaman/2");
    expect(first.entities[0].type).toBe("url");

    const cfg = await t.app.inject({ method: "GET", url: "/config" });
    expect(cfg.json().telegramChannel).toBe("almashaman");
  });

  it("саҳифалаб беради ва фақат админ яшира олади", async () => {
    const box = await inbox();
    for (let i = 1; i <= 3; i++) await box.handle({ message_id: i, date: 1_800_000_000 + i, chat: CH, text: `Пост ${i}` }, false);
    const p1 = (await t.app.inject({ method: "GET", url: "/channel/posts?limit=2" })).json();
    expect(p1.items.map((p: { text: string }) => p.text)).toEqual(["Пост 3", "Пост 2"]);
    const p2 = (await t.app.inject({ method: "GET", url: `/channel/posts?limit=2&before=${p1.next}` })).json();
    expect(p2.items.map((p: { text: string }) => p.text)).toEqual(["Пост 1"]);
    expect(p2.next).toBeNull();

    const u = await t.login("Ali");
    const denied = await t.app.inject({ method: "DELETE", url: `/channel/posts/${p1.items[0].id}`, headers: u.auth });
    expect(denied.statusCode).toBe(403);
  });
});

describe("эълонларни каналга чиқариш", () => {
  function fakeApi() {
    const sent: { kind: string; text: string; id: number }[] = [];
    const deleted: number[] = [];
    const edited: { id: number; text: string; markup: unknown }[] = [];
    let n = 100;
    const api: ChannelApi = {
      sendPhoto: async (_c, _p, o) => (sent.push({ kind: "photo", text: o.caption, id: ++n }), { message_id: n }),
      sendMessage: async (_c, text) => (sent.push({ kind: "text", text, id: ++n }), { message_id: n }),
      deleteMessage: async (_c, id) => deleted.push(id),
      editMessageCaption: async (_c, id, o) => (edited.push({ id, text: o.caption, markup: o.reply_markup }), true),
      editMessageText: async () => true,
    };
    return { api, sent, deleted, edited };
  }

  it("10 дақиқадан кейин чиқаради, бир марта; ёпилса каналдан ўчиради; эскиларини чиқармайди", async () => {
    const f = fakeApi();
    const a = await t.login("Ali");
    const item = await t.createItem(a.auth, "Велосипед", { wants: "Ноутбук" });
    const old = await t.createItem(a.auth, "Эски соат");
    await t.db.item.update({ where: { id: old.id }, data: { createdAt: new Date(Date.now() - 5 * 24 * 3600_000) } });

    let now = new Date();
    const pub = new ChannelPublisher({ db: t.db, cfg: t.cfg, api: f.api, now: () => now });
    expect(await pub.sweep()).toEqual({ posted: 0, removed: 0 });

    now = new Date(Date.now() + 11 * 60_000);
    expect((await pub.sweep()).posted).toBe(1);
    expect(f.sent).toHaveLength(1);
    expect(f.sent[0].text).toContain("<b>Велосипед</b>");
    expect(f.sent[0].text).toContain("Ноутбук");
    expect((await pub.sweep()).posted).toBe(0);
    expect((await t.db.item.findUniqueOrThrow({ where: { id: old.id } })).channelState).toBe(3);

    // Бот чиқарган эълон «Янгиликлар»да ҳам кўринади: номи, сайтдаги ҳаволаси ва каналдаги манзили билан.
    const news = (await t.app.inject({ method: "GET", url: "/channel/posts" })).json();
    expect(news.items.map((p: { id: string }) => p.id)).toEqual([`item-${item.id}`]);
    expect(news.items[0].text).toContain("Велосипед");
    expect(news.items[0].entities.at(-1).url).toBe(`https://obmen.example.uz/items/${item.id}`);
    expect(news.items[0].url).toBe(`https://t.me/almashaman/${f.sent[0].id}`);

    await t.app.inject({ method: "DELETE", url: `/items/${item.id}`, headers: a.auth });
    expect((await pub.sweep()).removed).toBe(1);
    expect(f.deleted).toEqual([f.sent[0].id]);
    expect((await t.app.inject({ method: "GET", url: "/channel/posts" })).json().items).toEqual([]);
  });

  it("матнни HTML учун хавфсиз қилади", () => {
    const html = channelCaption(
      { id: "x", title: "<script>", description: "a & b", category: "other", city: "tashkent_city", wants: null, free: true, photos: [] },
      "uz",
      "https://almashaman.uz",
    );
    expect(html).toContain("&lt;script&gt;");
    expect(html).toContain("a &amp; b");
    expect(html).toContain("🎁");
  });

  it("тугмалар ўрнига ҳаволалар (тугмали постда Telegram изоҳ ёзишни кўрсатмайди), тоифа белгиси бир марта", () => {
    const html = channelCaption(
      { id: "abc", title: "Степлер", description: "", category: "other", city: "tashkent_city", wants: null, free: false, photos: [] },
      "uz",
      "https://almashaman.uz",
    );
    expect(html).toContain('<a href="https://almashaman.uz/items/abc">👀 Кўриш ва таклиф юбориш</a>');
    expect(html).toContain('<a href="https://almashaman.uz/open?to=%2Fitems%2Fabc">📱 Иловада очиш</a>');
    expect(html.match(/📦/g)).toHaveLength(1);
  });

  it("эски тугмали постлар янги матн билан алмаштирилади ва тугмалари олиб ташланади", async () => {
    const f = fakeApi();
    const a = await t.login("Ali");
    const item = await t.createItem(a.auth, "Степлер");
    await t.db.item.update({ where: { id: item.id }, data: { channelState: 1, channelMsgId: 77, channelFmt: 1 } });
    const pub = new ChannelPublisher({ db: t.db, cfg: t.cfg, api: f.api });
    await pub.sweep();
    expect(f.edited).toEqual([{ id: 77, text: expect.stringContaining("<b>Степлер</b>"), markup: { inline_keyboard: [] } }]);
    expect((await t.db.item.findUniqueOrThrow({ where: { id: item.id } })).channelFmt).toBe(2);
    await pub.sweep();
    expect(f.edited).toHaveLength(1);
  });
});

describe("каналдаги эълонга изоҳлар", () => {
  const GROUP = { id: -100777, type: "supergroup" };
  const fwd = (channelMsg: number, groupMsg: number) => ({
    message_id: groupMsg,
    chat: GROUP,
    is_automatic_forward: true,
    sender_chat: { id: CH.id },
    forward_origin: { type: "channel", chat: CH, message_id: channelMsg },
  });
  const user = (id: number) => ({ id, is_bot: false, first_name: "Алишер", username: "alisher" });

  it("эгасига хабар беради: постга жавоб ва ип ичидаги жавоб; ўзиники, бот ва бегона каналники — йўқ", async () => {
    const a = await t.login("Ali");
    await t.db.user.update({ where: { id: a.id }, data: { telegramId: 5001n } });
    const item = await t.createItem(a.auth, "Эшик");
    await t.db.item.update({ where: { id: item.id }, data: { channelState: 1, channelMsgId: 42 } });
    const c = new ChannelComments({ db: t.db, cfg: t.cfg });

    // Пост гуруҳга кўчди — ип боғланади.
    expect(await c.handle(fwd(42, 300))).toEqual([]);
    expect((await t.db.item.findUniqueOrThrow({ where: { id: item.id } })).channelThreadId).toBe(300);

    const ev = await c.handle({ message_id: 301, message_thread_id: 300, chat: GROUP, from: user(9), text: "Нархи қанча?", reply_to_message: fwd(42, 300) });
    expect(ev).toHaveLength(1);
    expect(ev[0]).toMatchObject({ type: "channel_comment", text: "Нархи қанча?", author: "Алишер (@alisher)", url: "https://t.me/almashaman/42?comment=301" });

    // Бошқа изоҳга жавоб (ип ичида).
    const inThread = await c.handle({ message_id: 302, message_thread_id: 300, chat: GROUP, from: user(10), photo: [{}], reply_to_message: { message_id: 301, message_thread_id: 300, chat: GROUP } });
    expect(inThread[0]).toMatchObject({ text: "📷" });

    // Эгасининг ўзи, бот ва аноним админ — хабар йўқ.
    expect(await c.handle({ message_id: 303, message_thread_id: 300, chat: GROUP, from: user(5001), text: "Бор" })).toEqual([]);
    expect(await c.handle({ message_id: 304, message_thread_id: 300, chat: GROUP, from: { ...user(11), is_bot: true }, text: "spam" })).toEqual([]);
    expect(await c.handle({ message_id: 305, message_thread_id: 300, chat: GROUP, from: user(12), sender_chat: { id: CH.id }, text: "admin" })).toEqual([]);
    // Бошқа каналнинг пости.
    const other = { ...fwd(42, 400), forward_origin: { type: "channel", chat: { id: -100555, type: "channel", username: "other" }, message_id: 42 } };
    expect(await c.handle({ message_id: 401, chat: GROUP, from: user(9), text: "?", reply_to_message: other })).toEqual([]);
    // Гуруҳдаги оддий хабар.
    expect(await c.handle({ message_id: 500, chat: GROUP, from: user(9), text: "Салом" })).toEqual([]);

    // Хабар матни (эгаси тилида).
    const out = new TelegramNotifier({} as never, t.cfg).build(ev[0]);
    expect(out[0].text).toContain("Нархи қанча?");
    expect(out[0].text).toContain("Эшик");
  });

  it("бир одам бир эълонга соатига 5 тадан ортиқ хабар юбормайди", async () => {
    const a = await t.login("Ali");
    const item = await t.createItem(a.auth, "Соат");
    await t.db.item.update({ where: { id: item.id }, data: { channelState: 1, channelMsgId: 50, channelGroupId: BigInt(GROUP.id), channelThreadId: 600 } });
    const c = new ChannelComments({ db: t.db, cfg: t.cfg });
    let sent = 0;
    for (let i = 0; i < 8; i++) sent += (await c.handle({ message_id: 601 + i, message_thread_id: 600, chat: GROUP, from: user(9), text: `#${i}` })).length;
    expect(sent).toBe(5);
  });
});
