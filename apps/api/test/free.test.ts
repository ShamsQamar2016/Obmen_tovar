import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { offerInclude } from "../src/lib/serialize";
import { TelegramNotifier } from "../src/telegram/telegram-notifier";
import { setupTestApp } from "./helpers";

describe("«Текинга бераман»", () => {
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

  const req = (auth: Record<string, string>, targetItemId: string, extra: Record<string, unknown> = {}) =>
    t.app.inject({ method: "POST", url: "/offers", headers: auth, payload: { targetItemId, message: "Менга керак", ...extra } });

  it("текин буюм рўйхатда ажралиб туради ва free=1 билан фильтрланади", async () => {
    const a = await t.login("Ali");
    const gift = await t.createItem(a.auth, "Болалар кийими", { free: true });
    await t.createItem(a.auth, "Велосипед");
    expect(gift.free).toBe(true);
    const all = (await t.app.inject({ url: "/items" })).json();
    expect(all.items).toHaveLength(2);
    const free = (await t.app.inject({ url: "/items?free=1" })).json();
    expect(free.items.map((i: { id: string }) => i.id)).toEqual([gift.id]);
  });

  it("/sitemap текин буюми бор вилоятларни беради («Даром» саҳифалари учун)", async () => {
    const a = await t.login("Ali");
    await t.createItem(a.auth, "Болалар кийими", { free: true, city: "tashkent_city" });
    await t.createItem(a.auth, "Китоблар", { free: true, city: "tashkent_city" });
    await t.createItem(a.auth, "Велосипед", { city: "samarkand" });
    const hidden = await t.createItem(a.auth, "Стол", { free: true, city: "bukhara" });
    await t.app.inject({ method: "PATCH", url: `/items/${hidden.id}`, headers: a.auth, payload: { status: "HIDDEN" } });

    const r = (await t.app.inject({ url: "/sitemap" })).json();
    expect(r.free).toEqual([expect.objectContaining({ city: "tashkent_city", count: 2 })]);
  });

  it("буюмсиз сўров: қабул, тасдиқ ва буюм янги эгасига ўтади", async () => {
    const a = await t.login("Ali");
    const b = await t.login("Vali");
    const c = await t.login("Sami");
    const gift = await t.createItem(a.auth, "Болалар кийими", { free: true });

    const r1 = await req(b.auth, gift.id);
    expect(r1.statusCode).toBe(201);
    expect(r1.json()).toMatchObject({ offeredItem: null, cashTopUp: 0, message: "Менга керак" });
    const dup = await req(b.auth, gift.id);
    expect(dup.statusCode, dup.body).toBe(409);
    // Пул сўраб ёки буюм таклиф қилиб ҳам бўлмайди: барибир текин сўров бўлади.
    const r2 = await req(c.auth, gift.id, { cashTopUp: 5000 });
    expect(r2.json()).toMatchObject({ offeredItem: null, cashTopUp: 0 });

    const acc = await t.app.inject({ method: "POST", url: `/offers/${r1.json().id}/accept`, headers: a.auth });
    expect(acc.statusCode).toBe(200);
    expect(acc.json().status).toBe("ACCEPTED");
    // Иккинчи сўров ўзи ёпилади.
    expect((await t.db.offer.findUniqueOrThrow({ where: { id: r2.json().id } })).status).toBe("REJECTED");

    // Сўровчининг «Буюмларим»ида деал йўқ (унда буюм йўқ), эгасида бор.
    const mine = (await t.app.inject({ url: "/me/items", headers: a.auth })).json();
    expect(mine[0].deal).toMatchObject({ meConfirmed: false, partnerConfirmed: false });

    await t.app.inject({ method: "POST", url: `/offers/${r1.json().id}/confirm`, headers: a.auth });
    const done = await t.app.inject({ method: "POST", url: `/offers/${r1.json().id}/confirm`, headers: b.auth });
    expect(done.json().status).toBe("COMPLETED");

    const item = await t.db.item.findUniqueOrThrow({ where: { id: gift.id } });
    expect(item).toMatchObject({ ownerId: b.id, status: "HIDDEN", free: false });
    const trade = await t.db.trade.findFirstOrThrow({ where: { offerId: r1.json().id } });
    expect(trade).toMatchObject({ itemAId: null, itemBId: gift.id, userAId: b.id, userBId: a.id });

    // Занжирга кирмайди, тарихда «эвазига» йўқ.
    expect((await t.app.inject({ url: `/users/${b.id}/chain` })).json()).toEqual([]);
    const hist = (await t.app.inject({ url: `/items/${gift.id}/history` })).json();
    expect(hist).toHaveLength(1);
    expect(hist[0].exchangedFor).toBeNull();
    // Баҳо қўйса бўлади.
    const rv = await t.app.inject({ method: "POST", url: `/offers/${r1.json().id}/review`, headers: b.auth, payload: { rating: 5 } });
    expect(rv.statusCode).toBe(201);
  });

  it("келишув бекор бўлса, текин буюм яна бўшайди", async () => {
    const a = await t.login("Ali");
    const b = await t.login("Vali");
    const gift = await t.createItem(a.auth, "Китоблар", { free: true });
    const o = (await req(b.auth, gift.id)).json();
    await t.app.inject({ method: "POST", url: `/offers/${o.id}/accept`, headers: a.auth });
    const c = await t.app.inject({ method: "POST", url: `/offers/${o.id}/cancel`, headers: b.auth });
    expect(c.json().status).toBe("CANCELLED");
    expect((await t.db.item.findUniqueOrThrow({ where: { id: gift.id } })).status).toBe("ACTIVE");
  });

  it("оддий буюмга буюмсиз таклиф берилмайди; текинликни олиб ташласа сўровлар ёпилади", async () => {
    const a = await t.login("Ali");
    const b = await t.login("Vali");
    const plain = await t.createItem(a.auth, "Велосипед");
    expect((await req(b.auth, plain.id)).statusCode).toBe(400);

    const gift = await t.createItem(a.auth, "Китоблар", { free: true });
    const o = (await req(b.auth, gift.id)).json();
    t.notifier.clear();
    const p = await t.app.inject({ method: "PATCH", url: `/items/${gift.id}`, headers: a.auth, payload: { free: false } });
    expect(p.json().free).toBe(false);
    expect((await t.db.offer.findUniqueOrThrow({ where: { id: o.id } })).status).toBe("REJECTED");
    expect(t.notifier.events.map((e) => e.type)).toEqual(["offer_rejected"]);
  });

  it("Telegram хабарлари текин сўровга мос", async () => {
    const a = await t.login("Ali");
    const b = await t.login("Vali");
    const gift = await t.createItem(a.auth, "Китоблар", { free: true });
    const o = (await req(b.auth, gift.id)).json();
    const full = await t.db.offer.findUniqueOrThrow({ where: { id: o.id }, include: offerInclude });
    const n = new TelegramNotifier({} as never, t.cfg);
    const [out] = n.build({ type: "offer_new", offer: full });
    expect(out.text).toContain("текинга олмоқчи");
    const done = n.build({ type: "trade_completed", offer: full });
    expect(done.map((x) => x.text).join("\n")).toMatch(/текинга олдингиз[\s\S]*текинга бердингиз/);
    const msg = n.build({ type: "offer_cancelled", offer: full, by: b.id });
    expect(msg[0].text).toContain("🎁 текинга");
  });
});
