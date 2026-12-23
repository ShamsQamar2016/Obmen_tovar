import { formatPrice } from "@obmen/shared";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { offerInclude } from "../src/lib/serialize";
import { channelCaption } from "../src/services/channel";
import { TelegramNotifier } from "../src/telegram/telegram-notifier";
import { setupTestApp } from "./helpers";

describe("Сотув ва ижара эълонлари", () => {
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

  const ids = (r: { json: () => { items: { id: string }[] } }) => r.json().items.map((i) => i.id);

  it("сотув эълони нарх, валюта ва ҳолат билан сақланади", async () => {
    const a = await t.login("Ali");
    const phone = await t.createItem(a.auth, "iPhone 13", { kind: "sale", price: 6_500_000, currency: "UZS", condition: "used" });
    expect(phone).toMatchObject({ kind: "sale", free: false, price: 6_500_000, currency: "UZS", negotiable: false, rentPeriod: null, condition: "used", wants: null });
    // Ўзбекистонда уй нархлари 2 млрд сўмдан ошади: катта сонлар ҳам сақланади.
    const flat = await t.createItem(a.auth, "3 хонали уй", { kind: "sale", price: 3_200_000_000 });
    expect(flat.price).toBe(3_200_000_000);
    expect(flat.currency).toBe("UZS");
  });

  it("нархсиз сотув фақат «Келишилади» билан қабул қилинади", async () => {
    const a = await t.login("Ali");
    const bad = await t.app.inject({ method: "POST", url: "/items", headers: a.auth, payload: { title: "Диван", category: "furniture", city: "tashkent_city", kind: "sale" } });
    expect(bad.statusCode).toBe(400);
    expect(bad.json().error.code).toBe("price_required");
    const ok = await t.createItem(a.auth, "Диван", { kind: "sale", negotiable: true });
    expect(ok).toMatchObject({ kind: "sale", price: null, negotiable: true });
  });

  it("ижарада муддат бўлади (берилмаса — ойига), алмашувда нарх бўлмайди", async () => {
    const a = await t.login("Ali");
    const rent = await t.createItem(a.auth, "Перфоратор", { kind: "rent", price: 50_000, rentPeriod: "day" });
    expect(rent).toMatchObject({ kind: "rent", price: 50_000, rentPeriod: "day" });
    const flat = await t.createItem(a.auth, "Квартира", { kind: "rent", price: 400, currency: "USD" });
    expect(flat.rentPeriod).toBe("month");
    const swap = await t.createItem(a.auth, "Велосипед", { price: 100, wants: "самокат" });
    expect(swap).toMatchObject({ kind: "swap", price: null, currency: null, wants: "самокат" });
  });

  it("эски илова: free=true текин эълон, kind ҳам free бўлади; уй ҳайвони доим текин", async () => {
    const a = await t.login("Ali");
    const gift = await t.createItem(a.auth, "Китоблар", { free: true });
    expect(gift).toMatchObject({ kind: "free", free: true });
    const cat = await t.createItem(a.auth, "Мушукча", { category: "pets", kind: "sale", price: 100_000 });
    expect(cat).toMatchObject({ kind: "free", free: true, price: null });
  });

  it("рўйхат: тур бўйича филтр, нарх оралиғи ва нарх бўйича тартиб", async () => {
    const a = await t.login("Ali");
    const cheap = await t.createItem(a.auth, "Сичқонча", { kind: "sale", price: 50_000 });
    const mid = await t.createItem(a.auth, "Клавиатура", { kind: "sale", price: 300_000 });
    const dear = await t.createItem(a.auth, "Монитор", { kind: "sale", price: 2_000_000 });
    const deal = await t.createItem(a.auth, "Стол", { kind: "sale", negotiable: true });
    const usd = await t.createItem(a.auth, "Ноутбук", { kind: "sale", price: 500, currency: "USD" });
    const rent = await t.createItem(a.auth, "Палатка", { kind: "rent", price: 30_000, rentPeriod: "day" });
    const swap = await t.createItem(a.auth, "Велосипед");
    const gift = await t.createItem(a.auth, "Китоб", { kind: "free" });

    expect((await t.app.inject({ url: "/items?kind=sale" })).json().items).toHaveLength(5);
    expect(ids(await t.app.inject({ url: "/items?kind=rent" }))).toEqual([rent.id]);
    expect(ids(await t.app.inject({ url: "/items?kind=swap" }))).toEqual([swap.id]);
    expect(ids(await t.app.inject({ url: "/items?kind=free" }))).toEqual([gift.id]);
    expect(ids(await t.app.inject({ url: "/items?free=1" }))).toEqual([gift.id]);

    // Арзонлари олдин, нархи йўқлари («Келишилади») охирида.
    const asc = ids(await t.app.inject({ url: "/items?kind=sale&currency=UZS&sort=cheap" }));
    expect(asc).toEqual([cheap.id, mid.id, dear.id, deal.id]);
    const desc = ids(await t.app.inject({ url: "/items?kind=sale&currency=UZS&sort=expensive" }));
    expect(desc).toEqual([dear.id, mid.id, cheap.id, deal.id]);
    // Нарх оралиғи — шу валютада.
    expect(ids(await t.app.inject({ url: "/items?kind=sale&priceMin=100000&priceMax=1000000" }))).toEqual([mid.id]);
    expect(ids(await t.app.inject({ url: "/items?kind=sale&priceMax=1000&currency=USD" }))).toEqual([usd.id]);

    // Нарх бўйича тартибда ҳам саҳифалаш ишлайди.
    const p1 = (await t.app.inject({ url: "/items?kind=sale&currency=UZS&sort=cheap&limit=2" })).json();
    expect(p1.items.map((i: { id: string }) => i.id)).toEqual([cheap.id, mid.id]);
    const p2 = (await t.app.inject({ url: `/items?kind=sale&currency=UZS&sort=cheap&limit=2&cursor=${p1.nextCursor}` })).json();
    expect(p2.items.map((i: { id: string }) => i.id)).toEqual([dear.id, deal.id]);
  });

  it("харидор сотувчига ёзади: суҳбат очилади, қабул қилиш йўқ, қайта ёзса — ўша суҳбат", async () => {
    const a = await t.login("Ali");
    const b = await t.login("Vali");
    const phone = await t.createItem(a.auth, "iPhone 13", { kind: "sale", price: 6_500_000 });

    const r1 = await t.app.inject({ method: "POST", url: "/offers", headers: b.auth, payload: { targetItemId: phone.id, message: "Ҳали сотилмадими?" } });
    expect(r1.statusCode, r1.body).toBe(201);
    expect(r1.json()).toMatchObject({ offeredItem: null, status: "PENDING", message: "Ҳали сотилмадими?" });
    const offerId = r1.json().id;

    // Иккинчи марта ёзса — янги суҳбат эмас, аввалгисига хабар қўшилади.
    const r2 = await t.app.inject({ method: "POST", url: "/offers", headers: b.auth, payload: { targetItemId: phone.id, message: "5 млнга берасизми?" } });
    expect(r2.json().id).toBe(offerId);
    const msgs = (await t.app.inject({ url: `/offers/${offerId}/messages`, headers: a.auth })).json();
    expect(msgs.map((m: { text: string }) => m.text)).toContain("5 млнга берасизми?");

    // Эгаси жавоб ёзади, лекин «қабул қилиш» йўқ.
    const reply = await t.app.inject({ method: "POST", url: `/offers/${offerId}/messages`, headers: a.auth, payload: { text: "Ҳа, бор" } });
    expect(reply.statusCode).toBe(201);
    const acc = await t.app.inject({ method: "POST", url: `/offers/${offerId}/accept`, headers: a.auth });
    expect(acc.statusCode).toBe(409);
    expect(acc.json().error.code).toBe("chat_only");
    // Эълон банд бўлмайди: бошқалар ҳам ёза олади.
    expect((await t.app.inject({ url: `/items/${phone.id}` })).json().status).toBe("ACTIVE");
  });

  it("эълон тури ўзгарса, аввалги турга келган таклифлар ёпилади", async () => {
    const a = await t.login("Ali");
    const b = await t.login("Vali");
    const bike = await t.createItem(a.auth, "Велосипед");
    const mine = await t.createItem(b.auth, "Самокат");
    const offer = await t.app.inject({ method: "POST", url: "/offers", headers: b.auth, payload: { targetItemId: bike.id, offeredItemId: mine.id } });
    expect(offer.statusCode).toBe(201);

    const upd = await t.app.inject({ method: "PATCH", url: `/items/${bike.id}`, headers: a.auth, payload: { kind: "sale", price: 900_000 } });
    expect(upd.statusCode, upd.body).toBe(200);
    expect(upd.json()).toMatchObject({ kind: "sale", price: 900_000, wants: null });
    const o = (await t.app.inject({ url: `/offers/${offer.json().id}`, headers: b.auth })).json();
    expect(o).toMatchObject({ status: "REJECTED", closeReason: "changed" });

    // Фақат сарлавҳа ўзгарса, нарх сақланиб қолади.
    const upd2 = await t.app.inject({ method: "PATCH", url: `/items/${bike.id}`, headers: a.auth, payload: { title: "Тоғ велосипеди" } });
    expect(upd2.json()).toMatchObject({ kind: "sale", price: 900_000 });
    // Алмашувга қайтса — нарх ўчади.
    const upd3 = await t.app.inject({ method: "PATCH", url: `/items/${bike.id}`, headers: a.auth, payload: { kind: "swap" } });
    expect(upd3.json()).toMatchObject({ kind: "swap", price: null, currency: null });
  });

  it("телефон рақами фақат эгаси рухсат берса кўринади", async () => {
    const a = await t.login("Ali");
    await t.app.inject({ method: "PATCH", url: "/me", headers: a.auth, payload: { phone: "+998 90 123 45 67" } });
    const phone = await t.createItem(a.auth, "iPhone 13", { kind: "sale", price: 6_500_000 });
    expect((await t.app.inject({ url: `/items/${phone.id}` })).json().owner.phone).toBeNull();
    const me = (await t.app.inject({ method: "PATCH", url: "/me", headers: a.auth, payload: { showPhone: true } })).json();
    expect(me.showPhone).toBe(true);
    expect((await t.app.inject({ url: `/items/${phone.id}` })).json().owner.phone).toBe("+998 90 123 45 67");
  });

  it("нарх матни: сўм, доллар, ижара муддати ва «Келишилади»", () => {
    expect(formatPrice({ kind: "sale", price: 1_500_000, currency: "UZS", negotiable: false, rentPeriod: null }, "uz")).toBe("1 500 000 сўм");
    expect(formatPrice({ kind: "rent", price: 400, currency: "USD", negotiable: false, rentPeriod: "month" }, "uz")).toBe("$400 / ойига");
    expect(formatPrice({ kind: "sale", price: null, currency: "UZS", negotiable: true, rentPeriod: null }, "ru")).toBe("Договорная");
    expect(formatPrice({ kind: "swap", price: null, currency: null, negotiable: false, rentPeriod: null }, "uz")).toBeNull();
  });

  it("Telegram: каналда нарх кўринади, сотувчига «янги хабар» келади ва «қабул қилиш» тугмаси йўқ", async () => {
    const a = await t.login("Ali");
    const b = await t.login("Vali");
    const phone = await t.createItem(a.auth, "iPhone 13", { kind: "sale", price: 6_500_000 });
    const row = await t.db.item.findUniqueOrThrow({ where: { id: phone.id } });
    const caption = channelCaption(row, "uz", t.cfg.publicWebUrl);
    expect(caption).toContain("💰 Сотилади · <b>6 500 000 сўм</b>");
    expect(caption).toContain("Сотувчига ёзиш");

    const r = await t.app.inject({ method: "POST", url: "/offers", headers: b.auth, payload: { targetItemId: phone.id, message: "Салом" } });
    const full = await t.db.offer.findUniqueOrThrow({ where: { id: r.json().id }, include: offerInclude });
    const n = new TelegramNotifier({} as never, t.cfg);
    const [out] = n.build({ type: "offer_new", offer: full });
    expect(out.text).toContain("эълонингиз бўйича ёзди");
    const buttons = JSON.stringify(out.keyboard);
    expect(buttons).not.toContain("acc:");
    expect(buttons).toContain("rep:");
  });

  it("«Хабар бер»: фақат сотув эълонлари учун сақланган қидирув", async () => {
    const a = await t.login("Ali");
    const s = await t.app.inject({ method: "POST", url: "/me/searches", headers: a.auth, payload: { q: "", cities: [], kind: "sale" } });
    expect(s.statusCode, s.body).toBe(201);
    expect(s.json().kind).toBe("sale");
    const dup = await t.app.inject({ method: "POST", url: "/me/searches", headers: a.auth, payload: { q: "", cities: [], kind: "sale" } });
    expect(dup.statusCode).toBe(409);
    const other = await t.app.inject({ method: "POST", url: "/me/searches", headers: a.auth, payload: { q: "", cities: [], kind: "rent" } });
    expect(other.statusCode).toBe(201);
  });
});
