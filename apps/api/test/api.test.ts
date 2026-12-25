import { THUMB, thumb } from "@obmen/shared";
import sharp from "sharp";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { confirmLogin, upsertTelegramUser } from "../src/services/auth";
import { setupTestApp } from "./helpers";

let t: Awaited<ReturnType<typeof setupTestApp>>;

beforeAll(async () => {
  t = await setupTestApp();
});
afterAll(async () => {
  await t.app.close();
  await t.db.$disconnect();
});
beforeEach(async () => {
  await t.reset();
});

describe("ботдан сайтга кириш (/site)", () => {
  it("бир марталик ҳавола JWT'га алмашади, иккинчи марта ишламайди", async () => {
    const u = await t.login("Ботчи");
    const { createSiteLogin } = await import("../src/services/auth");
    const token = await createSiteLogin(t.db, u.id);
    const r = await t.app.inject({ method: "GET", url: `/auth/telegram/status?token=${token}` });
    expect(r.json()).toMatchObject({ status: "ok", user: { id: u.id } });
    const me = await t.app.inject({ method: "GET", url: "/me", headers: { authorization: `Bearer ${r.json().token}` } });
    expect(me.json().id).toBe(u.id);
    const again = await t.app.inject({ method: "GET", url: `/auth/telegram/status?token=${token}` });
    expect(again.json().status).toBe("expired");
  });
});

describe("иловага сайт орқали кириш (Google, почта)", () => {
  it("илова токен олади → сайтдаги фойдаланувчи тасдиқлайди → илова JWT олади", async () => {
    const start = await t.app.inject({ method: "POST", url: "/auth/app/start" });
    expect(start.statusCode).toBe(200);
    const { token } = start.json();
    expect((await t.app.inject({ method: "GET", url: `/auth/telegram/status?token=${token}` })).json()).toEqual({ status: "pending" });

    // Кирмаган одам тасдиқлай олмайди.
    const anon = await t.app.inject({ method: "POST", url: "/auth/app/confirm", payload: { token } });
    expect(anon.statusCode).toBe(401);

    const u = await t.login("Гуглчи");
    const ok = await t.app.inject({ method: "POST", url: "/auth/app/confirm", headers: u.auth, payload: { token } });
    expect(ok.json()).toEqual({ status: "ok" });
    const s = await t.app.inject({ method: "GET", url: `/auth/telegram/status?token=${token}` });
    expect(s.json()).toMatchObject({ status: "ok", user: { id: u.id } });

    // Бошқа одам ўша токенни қайта тасдиқлай олмайди.
    const other = await t.login("Бегона");
    const again = await t.app.inject({ method: "POST", url: "/auth/app/confirm", headers: other.auth, payload: { token } });
    expect(again.json()).toEqual({ status: "used" });
  });

  it("Telegram улаш токени бу йўл билан тасдиқланмайди", async () => {
    const u = await t.login("Уловчи");
    const link = await t.app.inject({ method: "POST", url: "/auth/telegram/link", headers: u.auth });
    const r = await t.app.inject({ method: "POST", url: "/auth/app/confirm", headers: u.auth, payload: { token: link.json().token } });
    expect(r.json()).toEqual({ status: "not_found" });
  });
});

describe("кириш", () => {
  it("Telegram орқали кириш: токен → бот тасдиқлайди → JWT", async () => {
    const start = await t.app.inject({ method: "POST", url: "/auth/telegram/start" });
    expect(start.statusCode).toBe(200);
    const { token, botUrl } = start.json();
    expect(botUrl).toBe(`https://t.me/obmen_test_bot?start=login_${token}`);

    let s = await t.app.inject({ method: "GET", url: `/auth/telegram/status?token=${token}` });
    expect(s.json()).toEqual({ status: "pending" });

    // Бот /start login_<token> олганда шундай қилади:
    const { user } = await upsertTelegramUser(t.db, { id: 777, first_name: "Азиз", username: "aziz" });
    expect(await confirmLogin(t.db, token, user.id)).toBe("ok");

    s = await t.app.inject({ method: "GET", url: `/auth/telegram/status?token=${token}` });
    const body = s.json();
    expect(body.status).toBe("ok");
    expect(body.user).toMatchObject({ name: "Азиз", telegramUsername: "aziz", telegramLinked: true });

    const me = await t.app.inject({ method: "GET", url: "/me", headers: { authorization: `Bearer ${body.token}` } });
    expect(me.json().id).toBe(user.id);

    // Токен бир марта ишлатилади
    s = await t.app.inject({ method: "GET", url: `/auth/telegram/status?token=${token}` });
    expect(s.json()).toEqual({ status: "expired" });
    expect(await confirmLogin(t.db, token, user.id)).toBe("already");
    const { user: other } = await upsertTelegramUser(t.db, { id: 778, first_name: "Бошқа" });
    expect(await confirmLogin(t.db, token, other.id)).toBe("used");
    expect(await confirmLogin(t.db, "no-such-token-123", user.id)).toBe("not_found");
  });

  it("янги Telegram фойдаланувчиси Telegram тилидан қатъи назар ўзбекча (кирилл) бошлайди", async () => {
    const ru = await upsertTelegramUser(t.db, { id: 1001, first_name: "Иван", language_code: "ru" });
    const zh = await upsertTelegramUser(t.db, { id: 1002, first_name: "Li", language_code: "zh-hans" });
    const other = await upsertTelegramUser(t.db, { id: 1003, first_name: "Hans", language_code: "de" });
    const latn = await upsertTelegramUser(t.db, { id: 1004, first_name: "Aziz", language_code: "uz-Latn" });
    expect([ru.user.lang, zh.user.lang, other.user.lang, latn.user.lang]).toEqual(["uz", "uz", "uz", "uz"]);
  });

  it("хатолик матни Accept-Language бўйича таржима қилинади", async () => {
    const msg = async (lang?: string) =>
      (await t.app.inject({ method: "GET", url: "/me", headers: lang ? { "accept-language": lang } : {} })).json().error.message;
    expect(await msg()).toBe("Аввал тизимга киринг");
    expect(await msg("ru-RU,ru;q=0.9")).toBe("Сначала войдите в систему");
    expect(await msg("en")).toBe("Please log in first");
    expect(await msg("zh-CN")).toBe("请先登录");
    expect(await msg("oz")).toBe("Avval tizimga kiring");
    expect(await msg("uz-Latn-UZ")).toBe("Avval tizimga kiring");
    expect(await msg("uz-Cyrl")).toBe("Аввал тизимга киринг");
    expect(await msg("de, en;q=0.5")).toBe("Please log in first");
  });

  it("токенсиз ҳимояланган йўллар 401 қайтаради", async () => {
    const r = await t.app.inject({ method: "GET", url: "/me" });
    expect(r.statusCode).toBe(401);
  });

  it("профилни таҳрирлаш", async () => {
    const a = await t.login("Ali");
    const r = await t.app.inject({
      method: "PATCH",
      url: "/me",
      headers: a.auth,
      payload: { city: "samarkand", phone: "+998 90 123 45 67", notifyTelegram: false, lang: "ru" },
    });
    expect(r.statusCode).toBe(200);
    expect(r.json()).toMatchObject({ city: "samarkand", phone: "+998 90 123 45 67", notifyTelegram: false, lang: "ru" });
    const bad = await t.app.inject({ method: "PATCH", url: "/me", headers: a.auth, payload: { city: "Москва" } });
    expect(bad.statusCode).toBe(400);
  });
});

describe("буюмлар", () => {
  it("жойлаш, қидириш, филтрлаш ва саҳифалаш", async () => {
    const a = await t.login("Ali");
    await t.createItem(a.auth, "Қизил скрепка", { wants: "Ручка" });
    await t.createItem(a.auth, "Велосипед", { category: "sport", city: "samarkand" });
    await t.createItem(a.auth, "iPhone 12", { category: "phones" });

    let r = await t.app.inject({ method: "GET", url: "/items" });
    expect(r.json().items).toHaveLength(3);

    r = await t.app.inject({ method: "GET", url: `/items?q=${encodeURIComponent("скрепка")}` });
    expect(r.json().items.map((i: { title: string }) => i.title)).toEqual(["Қизил скрепка"]);

    r = await t.app.inject({ method: "GET", url: `/items?q=${encodeURIComponent("ручка")}` });
    expect(r.json().items).toHaveLength(1); // "нимага алмашаман" майдони бўйича ҳам топади

    r = await t.app.inject({ method: "GET", url: "/items?city=samarkand" });
    expect(r.json().items.map((i: { title: string }) => i.title)).toEqual(["Велосипед"]);

    r = await t.app.inject({ method: "GET", url: "/items?category=phones" });
    expect(r.json().items).toHaveLength(1);

    // Бир нечта ҳудуд: Тошкент шаҳри + Самарқанд (createItem'да асосий ҳудуд tashkent_city).
    await t.createItem(a.auth, "Чайнак", { city: "tashkent" });
    r = await t.app.inject({ method: "GET", url: "/items?city=tashkent_city,samarkand" });
    expect(r.json().items).toHaveLength(3);
    r = await t.app.inject({ method: "GET", url: "/items?city=tashkent_city,tashkent" });
    expect(r.json().items.map((i: { title: string }) => i.title).sort()).toEqual(["iPhone 12", "Қизил скрепка", "Чайнак"].sort());
    expect((await t.app.inject({ method: "GET", url: "/items?city=tashkent,mars" })).statusCode).toBe(400);
    await t.db.item.deleteMany({ where: { title: "Чайнак" } });

    const p1 = (await t.app.inject({ method: "GET", url: "/items?limit=2" })).json();
    expect(p1.items).toHaveLength(2);
    expect(p1.nextCursor).toBeTruthy();
    const p2 = (await t.app.inject({ method: "GET", url: `/items?limit=2&cursor=${p1.nextCursor}` })).json();
    expect(p2.items).toHaveLength(1);
    expect(p2.nextCursor).toBeNull();
  });

  it("бегона расм манзилини қабул қилмайди, ўзимизникини нисбий қилиб сақлайди", async () => {
    const a = await t.login("Ali");
    const bad = await t.app.inject({
      method: "POST",
      url: "/items",
      headers: a.auth,
      payload: { title: "Нарса", category: "other", city: "andijan", photos: ["https://evil.com/x.jpg"] },
    });
    expect(bad.statusCode).toBe(400);
    const ok = await t.createItem(a.auth, "Нарса", { photos: ["https://api.example.uz/uploads/abc.jpg"] });
    expect(ok.photos).toEqual(["https://api.example.uz/uploads/abc.jpg"]);
    const row = await t.db.item.findUniqueOrThrow({ where: { id: ok.id } });
    expect(row.photos).toEqual(["/uploads/abc.jpg"]);
  });

  it("бошқанинг буюмини ўзгартириб ёки ўчириб бўлмайди", async () => {
    const a = await t.login("Ali");
    const b = await t.login("Bobur");
    const item = await t.createItem(a.auth, "Соат");
    const r1 = await t.app.inject({ method: "PATCH", url: `/items/${item.id}`, headers: b.auth, payload: { title: "Менинг" } });
    expect(r1.statusCode).toBe(403);
    const r2 = await t.app.inject({ method: "DELETE", url: `/items/${item.id}`, headers: b.auth });
    expect(r2.statusCode).toBe(403);
  });

  async function upload(auth: Record<string, string>, body: Buffer, type = "image/png") {
    const boundary = "----obmen";
    const payload = Buffer.concat([
      Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="a.png"\r\nContent-Type: ${type}\r\n\r\n`),
      body,
      Buffer.from(`\r\n--${boundary}--\r\n`),
    ]);
    return t.app.inject({
      method: "POST",
      url: "/uploads",
      headers: { ...auth, "content-type": `multipart/form-data; boundary=${boundary}` },
      payload,
    });
  }

  it("расм юклаш: кичрайтириб базага сақлайди ва беради", async () => {
    const a = await t.login("Ali");
    // 3000×2000 ли расм (телефон расмига ўхшаш катта)
    const big = await sharp({ create: { width: 3000, height: 2000, channels: 3, background: "#3a7" } }).png().toBuffer();
    const r = await upload(a.auth, big);
    expect(r.statusCode).toBe(201);
    const { url, absoluteUrl } = r.json();
    expect(url).toMatch(/^\/photos\/[a-f0-9]{32}\.jpg$/);
    expect(absoluteUrl).toBe(`https://api.example.uz${url}`);

    const get = await t.app.inject({ method: "GET", url });
    expect(get.statusCode).toBe(200);
    expect(get.headers["content-type"]).toBe("image/jpeg");
    expect(get.headers["cache-control"]).toContain("immutable");
    const meta = await sharp(get.rawPayload).metadata();
    expect([meta.format, meta.width, meta.height]).toEqual(["jpeg", 1600, 1067]);

    // Рўйхат учун кичиги: иккинчи марта хотирадан ҳам ўша расм келади; рухсат этилмаган ўлчам тўлиқ расмни беради.
    for (let i = 0; i < 2; i++) {
      const small = await t.app.inject({ method: "GET", url: thumb(url, THUMB.card) });
      expect(small.headers["content-type"]).toBe("image/jpeg");
      expect((await sharp(small.rawPayload).metadata()).width).toBe(640);
      expect(small.rawPayload.length).toBeLessThan(get.rawPayload.length);
    }
    const odd = await t.app.inject({ method: "GET", url: `${url}?w=777` });
    expect((await sharp(odd.rawPayload).metadata()).width).toBe(1600);

    // Юкланган расмни буюмга қўйиш мумкин
    const item = await t.createItem(a.auth, "Расмли нарса", { photos: [absoluteUrl] });
    expect(item.photos).toEqual([absoluteUrl]);
  });

  it("телефон расм турини ҳар хил айтса ҳам қабул қилади", async () => {
    const a = await t.login("Ali");
    const jpg = await sharp({ create: { width: 40, height: 30, channels: 3, background: "#e33" } }).jpeg().toBuffer();
    for (const type of ["image/jpg", "image/heif", "application/octet-stream"]) {
      const r = await upload(a.auth, jpg, type);
      expect(r.statusCode, type).toBe(201);
    }
    const pdf = await upload(a.auth, jpg, "application/pdf");
    expect(pdf.statusCode).toBe(400);
  });

  it("расм бўлмаган файлни ва йўқ расмни рад этади", async () => {
    const a = await t.login("Ali");
    const bad = await upload(a.auth, Buffer.from("бу расм эмас"));
    expect(bad.statusCode).toBe(400);
    const none = await t.app.inject({ method: "GET", url: `/photos/${"0".repeat(32)}.jpg` });
    expect(none.statusCode).toBe(404);
    expect((await t.app.inject({ method: "GET", url: `/photos/${"0".repeat(32)}.jpg?w=640` })).statusCode).toBe(404);
    const weird = await t.app.inject({ method: "GET", url: "/photos/..%2F..%2Fetc%2Fpasswd" });
    expect(weird.statusCode).toBe(404);
  });
});

describe("таклифлар ва алмашув", () => {
  it("тўлиқ жараён: таклиф → қабул → иккала тасдиқ → эгалар алмашади → занжир", async () => {
    const a = await t.login("Ali");
    const b = await t.login("Bobur");
    const c = await t.login("Sardor");
    const clip = await t.createItem(a.auth, "Қизил скрепка");
    const pen = await t.createItem(b.auth, "Балиқ шаклидаги ручка");
    const cBook = await t.createItem(c.auth, "Китоб");

    // Бобур ручкасини скрепкага таклиф қилади, Сардор ҳам китобини
    const r = await t.app.inject({
      method: "POST",
      url: "/offers",
      headers: b.auth,
      payload: { targetItemId: clip.id, offeredItemId: pen.id, cashTopUp: 5000, message: "Алмашамизми?" },
    });
    expect(r.statusCode).toBe(201);
    const offer = r.json();
    expect(offer).toMatchObject({ status: "PENDING", cashTopUp: 5000, toUser: { id: a.id }, fromUser: { id: b.id } });
    const other = (
      await t.app.inject({ method: "POST", url: "/offers", headers: c.auth, payload: { targetItemId: clip.id, offeredItemId: cBook.id } })
    ).json();
    expect(t.notifier.events.map((e) => e.type)).toEqual(["offer_new", "offer_new"]);

    // Такрорий таклиф рад этилади
    const dup = await t.app.inject({ method: "POST", url: "/offers", headers: b.auth, payload: { targetItemId: clip.id, offeredItemId: pen.id } });
    expect(dup.statusCode).toBe(409);

    // Кирувчи/чиқувчи рўйхатлар
    const inbox = (await t.app.inject({ method: "GET", url: "/offers?box=incoming", headers: a.auth })).json();
    expect(inbox).toHaveLength(2);
    const summary = (await t.app.inject({ method: "GET", url: "/me/summary", headers: a.auth })).json();
    expect(summary).toEqual({ incomingPending: 2, activeTrades: 0 });

    // Таклиф берувчи ўзи қабул қила олмайди
    const wrong = await t.app.inject({ method: "POST", url: `/offers/${offer.id}/accept`, headers: b.auth });
    expect(wrong.statusCode).toBe(403);

    t.notifier.clear();
    const acc = await t.app.inject({ method: "POST", url: `/offers/${offer.id}/accept`, headers: a.auth });
    expect(acc.statusCode).toBe(200);
    expect(acc.json().status).toBe("ACCEPTED");
    expect(acc.json().offeredItem.status).toBe("RESERVED");
    expect(acc.json().targetItem.status).toBe("RESERVED");
    // Сардорнинг таклифи автоматик рад этилди ва унга хабар кетди
    const otherNow = await t.db.offer.findUniqueOrThrow({ where: { id: other.id } });
    expect(otherNow.status).toBe("REJECTED");
    expect(t.notifier.events.map((e) => e.type)).toEqual(["offer_accepted", "offer_rejected"]);

    // Банд буюм рўйхатда кўринмайди ва унга таклиф бериб бўлмайди
    const list = (await t.app.inject({ method: "GET", url: "/items" })).json();
    expect(list.items.map((i: { id: string }) => i.id)).toEqual([cBook.id]);

    // Суҳбат
    const msg = await t.app.inject({ method: "POST", url: `/offers/${offer.id}/messages`, headers: b.auth, payload: { text: "Эртага соат 10да?" } });
    expect(msg.statusCode).toBe(201);
    const msgs = (await t.app.inject({ method: "GET", url: `/offers/${offer.id}/messages`, headers: a.auth })).json();
    expect(msgs.map((m: { text: string }) => m.text)).toEqual(["Эртага соат 10да?"]);
    const spy = await t.app.inject({ method: "GET", url: `/offers/${offer.id}/messages`, headers: c.auth });
    expect(spy.statusCode).toBe(403);

    // Иккала томон тасдиқлайди
    t.notifier.clear();
    const c1 = (await t.app.inject({ method: "POST", url: `/offers/${offer.id}/confirm`, headers: a.auth })).json();
    expect(c1).toMatchObject({ status: "ACCEPTED", toConfirmed: true, fromConfirmed: false });
    const c2 = (await t.app.inject({ method: "POST", url: `/offers/${offer.id}/confirm`, headers: b.auth })).json();
    expect(c2.status).toBe("COMPLETED");
    expect(t.notifier.events.map((e) => e.type)).toEqual(["offer_confirmed_by_one", "trade_completed"]);

    // Эгалар алмашди, буюмлар яширин (янги эгаси қайта жойлаши мумкин)
    const clipNow = await t.db.item.findUniqueOrThrow({ where: { id: clip.id } });
    const penNow = await t.db.item.findUniqueOrThrow({ where: { id: pen.id } });
    expect(clipNow).toMatchObject({ ownerId: b.id, status: "HIDDEN" });
    expect(penNow).toMatchObject({ ownerId: a.id, status: "HIDDEN" });

    // Али ручкани қайта алмашувга қўяди
    const relist = await t.app.inject({ method: "PATCH", url: `/items/${pen.id}`, headers: a.auth, payload: { status: "ACTIVE" } });
    expect(relist.json()).toMatchObject({ status: "ACTIVE", owner: { id: a.id } });

    // Занжир
    const chainA = (await t.app.inject({ method: "GET", url: `/users/${a.id}/chain` })).json();
    expect(chainA).toHaveLength(1);
    expect(chainA[0]).toMatchObject({ gave: { id: clip.id }, got: { id: pen.id }, partner: { id: b.id }, cash: -5000 });
    const chainB = (await t.app.inject({ method: "GET", url: `/users/${b.id}/chain` })).json();
    expect(chainB[0]).toMatchObject({ gave: { id: pen.id }, got: { id: clip.id }, cash: 5000 });

    const history = (await t.app.inject({ method: "GET", url: `/items/${clip.id}/history` })).json();
    expect(history[0]).toMatchObject({ from: { id: a.id }, to: { id: b.id }, exchangedFor: { id: pen.id } });

    const profile = (await t.app.inject({ method: "GET", url: `/users/${a.id}` })).json();
    expect(profile.tradesCount).toBe(1);
  });

  it("рад этиш ва бекор қилиш; келишилган алмашув бекор бўлса буюмлар қайтади", async () => {
    const a = await t.login("Ali");
    const b = await t.login("Bobur");
    const x = await t.createItem(a.auth, "Гитара");
    const y = await t.createItem(b.auth, "Самокат");
    const z = await t.createItem(b.auth, "Наушник");

    const o1 = (await t.app.inject({ method: "POST", url: "/offers", headers: b.auth, payload: { targetItemId: x.id, offeredItemId: y.id } })).json();
    const rej = await t.app.inject({ method: "POST", url: `/offers/${o1.id}/reject`, headers: a.auth });
    expect(rej.json().status).toBe("REJECTED");
    const again = await t.app.inject({ method: "POST", url: `/offers/${o1.id}/accept`, headers: a.auth });
    expect(again.statusCode).toBe(409);

    const o2 = (await t.app.inject({ method: "POST", url: "/offers", headers: b.auth, payload: { targetItemId: x.id, offeredItemId: z.id } })).json();
    await t.app.inject({ method: "POST", url: `/offers/${o2.id}/accept`, headers: a.auth });
    // Келишилган буюмни ўчириб бўлмайди
    const del = await t.app.inject({ method: "DELETE", url: `/items/${x.id}`, headers: a.auth });
    expect(del.statusCode).toBe(409);

    t.notifier.clear();
    const cancel = await t.app.inject({ method: "POST", url: `/offers/${o2.id}/cancel`, headers: a.auth });
    expect(cancel.json().status).toBe("CANCELLED");
    expect((await t.db.item.findUniqueOrThrow({ where: { id: x.id } })).status).toBe("ACTIVE");
    expect((await t.db.item.findUniqueOrThrow({ where: { id: z.id } })).status).toBe("ACTIVE");
    expect(t.notifier.events).toHaveLength(1);
    expect(t.notifier.events[0]).toMatchObject({ type: "offer_cancelled", by: a.id });
  });

  it("ўз буюмига ёки бошқанинг буюмини таклиф қилиб бўлмайди", async () => {
    const a = await t.login("Ali");
    const b = await t.login("Bobur");
    const x = await t.createItem(a.auth, "Гитара");
    const y = await t.createItem(b.auth, "Самокат");
    const own = await t.app.inject({ method: "POST", url: "/offers", headers: a.auth, payload: { targetItemId: x.id, offeredItemId: x.id } });
    expect(own.statusCode).toBe(400);
    const steal = await t.app.inject({ method: "POST", url: "/offers", headers: a.auth, payload: { targetItemId: y.id, offeredItemId: y.id } });
    expect(steal.statusCode).toBe(400);
    const notMine = await t.app.inject({ method: "POST", url: "/offers", headers: b.auth, payload: { targetItemId: x.id, offeredItemId: x.id } });
    expect(notMine.statusCode).toBe(400);
  });

  it("буюм ўчирилса унга келган таклифлар ёпилади", async () => {
    const a = await t.login("Ali");
    const b = await t.login("Bobur");
    const x = await t.createItem(a.auth, "Гитара");
    const y = await t.createItem(b.auth, "Самокат");
    const o = (await t.app.inject({ method: "POST", url: "/offers", headers: b.auth, payload: { targetItemId: x.id, offeredItemId: y.id } })).json();
    t.notifier.clear();
    const del = await t.app.inject({ method: "DELETE", url: `/items/${x.id}`, headers: a.auth });
    expect(del.statusCode).toBe(204);
    expect((await t.db.offer.findUniqueOrThrow({ where: { id: o.id } })).status).toBe("REJECTED");
    expect(t.notifier.events[0]).toMatchObject({ type: "offer_rejected", auto: true });
    const get = await t.app.inject({ method: "GET", url: `/items/${x.id}` });
    expect(get.statusCode).toBe(404);
  });
});

describe("баҳо ва шарҳлар", () => {
  async function completedTrade() {
    const a = await t.login("Ali");
    const b = await t.login("Bobur");
    const clip = await t.createItem(a.auth, "Қизил скрепка");
    const pen = await t.createItem(b.auth, "Ручка");
    const offer = (
      await t.app.inject({ method: "POST", url: "/offers", headers: b.auth, payload: { targetItemId: clip.id, offeredItemId: pen.id } })
    ).json();
    const rate = (auth: Record<string, string>, payload: unknown) =>
      t.app.inject({ method: "POST", url: `/offers/${offer.id}/review`, headers: auth, payload: payload as object });
    return { a, b, offer, rate };
  }

  it("фақат якунланган алмашувдан кейин ва фақат томонлар баҳо қўя олади", async () => {
    const { a, offer, rate } = await completedTrade();
    expect((await rate(a.auth, { rating: 5 })).statusCode).toBe(409); // ҳали қабул қилинмаган

    await t.app.inject({ method: "POST", url: `/offers/${offer.id}/accept`, headers: a.auth });
    expect((await rate(a.auth, { rating: 5 })).statusCode).toBe(409); // қабул қилинган, лекин ҳали алмашилмаган

    const stranger = await t.login("Sardor");
    expect((await rate(stranger.auth, { rating: 1 })).statusCode).toBe(403);
  });

  it("баҳо қўйиш, ўзгартириш, профилда ўртача баҳо ва хабарнома", async () => {
    const { a, b, offer, rate } = await completedTrade();
    await t.app.inject({ method: "POST", url: `/offers/${offer.id}/accept`, headers: a.auth });
    await t.app.inject({ method: "POST", url: `/offers/${offer.id}/confirm`, headers: a.auth });
    await t.app.inject({ method: "POST", url: `/offers/${offer.id}/confirm`, headers: b.auth });
    t.notifier.clear();

    // Нотўғри баҳолар
    for (const bad of [{ rating: 0 }, { rating: 6 }, { rating: 4.5 }, {}, { rating: 5, text: "x".repeat(501) }]) {
      expect((await rate(a.auth, bad)).statusCode, JSON.stringify(bad).slice(0, 40)).toBe(400);
    }

    // Али Бобурга 4 қўяди → Бобурга хабар боради
    const r1 = await rate(a.auth, { rating: 4, text: "  Ҳаммаси яхши ўтди  " });
    expect(r1.statusCode).toBe(201);
    expect(r1.json()).toMatchObject({ rating: 4, text: "Ҳаммаси яхши ўтди", author: { id: a.id } });
    expect(t.notifier.events).toHaveLength(1);
    expect(t.notifier.events[0]).toMatchObject({ type: "review_new", review: { rating: 4, targetId: b.id } });

    // Ўзгартирса — янги ёзув эмас, хабар ҳам қайта бормайди
    t.notifier.clear();
    const r2 = await rate(a.auth, { rating: 5, text: "" });
    expect(r2.statusCode).toBe(200);
    expect(r2.json()).toMatchObject({ rating: 5, text: null });
    expect(t.notifier.events).toHaveLength(0);

    // Бобур ҳам Алига 3 қўяди
    await rate(b.auth, { rating: 3 });

    // Таклиф саҳифасида иккала баҳо кўринади (ҳар ким ўзиникини myReview сифатида)
    const forA = (await t.app.inject({ method: "GET", url: `/offers/${offer.id}`, headers: a.auth })).json();
    expect(forA.myReview).toMatchObject({ rating: 5 });
    expect(forA.partnerReview).toMatchObject({ rating: 3, author: { id: b.id } });

    // Профилда ўртача баҳо ва шарҳлар
    const pb = (await t.app.inject({ method: "GET", url: `/users/${b.id}` })).json();
    expect(pb.rating).toEqual({ avg: 5, count: 1 });
    expect(pb.reviews).toHaveLength(1);
    expect(pb.reviews[0]).toMatchObject({ rating: 5, author: { name: "Ali" } });
    const pc = (await t.app.inject({ method: "GET", url: `/users/${(await t.login("Yangi")).id}` })).json();
    expect(pc.rating).toEqual({ avg: null, count: 0 });
  });
});

describe("сараланганлар (юракча)", () => {
  it("қўшиш, рўйхат, ID'лар, олиб ташлаш", async () => {
    const a = await t.login("Сотувчи");
    const b = await t.login("Харидор");
    const x = await t.createItem(a.auth, "Соат");
    const y = await t.createItem(a.auth, "Китоб");

    const anon = await t.app.inject({ method: "PUT", url: `/items/${x.id}/favorite` });
    expect(anon.statusCode).toBe(401);

    for (const id of [x.id, y.id, x.id]) {
      const r = await t.app.inject({ method: "PUT", url: `/items/${id}/favorite`, headers: b.auth });
      expect(r.json()).toEqual({ favorite: true });
    }
    const ids = await t.app.inject({ method: "GET", url: "/me/favorites/ids", headers: b.auth });
    expect(ids.json().sort()).toEqual([x.id, y.id].sort());
    const list = await t.app.inject({ method: "GET", url: "/me/favorites", headers: b.auth });
    expect(list.json().map((i: { title: string }) => i.title)).toEqual(["Китоб", "Соат"]);

    // Эгаси эълонни ўчирса, рўйхатда кўринмайди.
    await t.app.inject({ method: "DELETE", url: `/items/${y.id}`, headers: a.auth });
    const list2 = await t.app.inject({ method: "GET", url: "/me/favorites", headers: b.auth });
    expect(list2.json().map((i: { id: string }) => i.id)).toEqual([x.id]);
    const gone = await t.app.inject({ method: "PUT", url: `/items/${y.id}/favorite`, headers: b.auth });
    expect(gone.statusCode).toBe(404);

    const del = await t.app.inject({ method: "DELETE", url: `/items/${x.id}/favorite`, headers: b.auth });
    expect(del.json()).toEqual({ favorite: false });
    const list3 = await t.app.inject({ method: "GET", url: "/me/favorites", headers: b.auth });
    expect(list3.json()).toEqual([]);
  });
});

describe("қидирув тизимлари учун", () => {
  it("/sitemap фаол эълонларни ва тоифа+вилоят жуфтларини беради; x-no-view кўришни санамайди", async () => {
    const a = await t.login("Эгаси");
    const x = await t.createItem(a.auth, "Велосипед", { category: "sport", city: "samarkand" });
    await t.createItem(a.auth, "Тўп", { category: "sport", city: "samarkand" });
    const hidden = await t.createItem(a.auth, "Яширин");
    await t.app.inject({ method: "PATCH", url: `/items/${hidden.id}`, headers: a.auth, payload: { status: "HIDDEN" } });

    const r = (await t.app.inject({ method: "GET", url: "/sitemap" })).json();
    expect(r.items).toHaveLength(2);
    expect(r.groups).toEqual([expect.objectContaining({ category: "sport", city: "samarkand", count: 2 })]);

    await t.app.inject({ method: "GET", url: `/items/${x.id}`, headers: { "x-no-view": "1" } });
    await t.app.inject({ method: "GET", url: `/items/${x.id}` });
    // Жавобдаги views сўровдан олдинги қиймат: 2-ўқишда фақат битта (оддий) кўриш саналган бўлади.
    expect((await t.app.inject({ method: "GET", url: `/items/${x.id}`, headers: { "x-no-view": "1" } })).json().views).toBe(1);
  });
});

describe("қидирувда таклифлар (/items/suggest)", () => {
  it("ҳарфлардан бошланадиган эълонлар, кирилл/лотин фарқсиз, мос тоифалар", async () => {
    const a = await t.login("Сотувчи");
    await t.createItem(a.auth, "Телефон Samsung A52", { category: "phones" });
    await t.createItem(a.auth, "Телевизор LG", { category: "electronics" });
    await t.createItem(a.auth, "Эски телескоп", { category: "hobby" });
    await t.createItem(a.auth, "Tennis raketkasi", { category: "sport" });
    await t.createItem(a.auth, "Велосипед");

    const titles = async (q: string) =>
      (await t.app.inject({ method: "GET", url: `/items/suggest?q=${encodeURIComponent(q)}` })).json().items.map((i: { title: string }) => i.title);

    // «Т» — номи ёки ундаги сўз т/t билан бошланадиганлар; аввал номи шундан бошланадиганлар.
    const t1 = await titles("т");
    expect(t1.slice(0, 3).sort()).toEqual(["Tennis raketkasi", "Телевизор LG", "Телефон Samsung A52"]);
    expect(t1).toContain("Эски телескоп");
    expect(t1).not.toContain("Велосипед");
    // «те» → торайди; «теле» → «Tennis» йўқ.
    expect((await titles("теле")).sort()).toEqual(["Телевизор LG", "Телефон Samsung A52", "Эски телескоп"]);
    // Лотинда ёзса ҳам топади.
    expect((await titles("telef"))).toEqual(["Телефон Samsung A52"]);
    // Махсус белгилар ҳаммасини очиб юбормайди.
    expect(await titles("%")).toEqual([]);

    const cats = (await t.app.inject({ method: "GET", url: "/items/suggest?q=tel" })).json().categories;
    expect(cats).toContain("phones");
  });
});
