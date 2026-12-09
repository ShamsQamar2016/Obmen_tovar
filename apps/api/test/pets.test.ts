import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { setupTestApp } from "./helpers";

describe("«Уй ҳайвонлари» — фақат текинга", () => {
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

  it("эълон доим текин бўлади, эвазига ҳеч нарса сўралмайди", async () => {
    const a = await t.login("Ali");
    const cat = await t.createItem(a.auth, "Мушукча", { category: "pets", free: false, wants: "Телефон" });
    expect(cat).toMatchObject({ category: "pets", free: true, wants: null });
  });

  it("жонивор сўзи фақат шу тоифада рухсат", async () => {
    const a = await t.login("Ali");
    const bad = await t.app.inject({
      method: "POST",
      url: "/items",
      headers: a.auth,
      payload: { title: "Мушукча бераман", category: "other", city: "tashkent_city" },
    });
    expect(bad.statusCode).toBe(400);
    expect(bad.json().error.code).toBe("live_animal");
    await t.createItem(a.auth, "Мушукча бераман", { category: "pets" });
  });

  it("уй ҳайвонини алмашувга таклиф қилиб бўлмайди, лекин текинга сўраса бўлади", async () => {
    const a = await t.login("Ali");
    const b = await t.login("Vali");
    const bike = await t.createItem(a.auth, "Велосипед");
    const cat = await t.createItem(b.auth, "Мушукча", { category: "pets" });
    const swap = await t.app.inject({
      method: "POST",
      url: "/offers",
      headers: b.auth,
      payload: { targetItemId: bike.id, offeredItemId: cat.id },
    });
    expect(swap.statusCode).toBe(400);
    expect(swap.json().error.code).toBe("pet_not_tradable");

    const want = await t.app.inject({ method: "POST", url: "/offers", headers: a.auth, payload: { targetItemId: cat.id } });
    expect(want.statusCode).toBe(201);
    expect(want.json()).toMatchObject({ offeredItem: null, cashTopUp: 0 });
  });

  it("тоифа «Уй ҳайвонлари»га ўзгарса, текин бўлади ва алмашув таклифлари ёпилади", async () => {
    const a = await t.login("Ali");
    const b = await t.login("Vali");
    const item = await t.createItem(a.auth, "Совға", { category: "other" });
    const mine = await t.createItem(b.auth, "Самокат");
    const offer = await t.app.inject({
      method: "POST",
      url: "/offers",
      headers: b.auth,
      payload: { targetItemId: item.id, offeredItemId: mine.id },
    });
    expect(offer.statusCode).toBe(201);

    const r = await t.app.inject({ method: "PATCH", url: `/items/${item.id}`, headers: a.auth, payload: { category: "pets", free: false } });
    expect(r.statusCode, r.body).toBe(200);
    const fresh = await t.db.item.findUniqueOrThrow({ where: { id: item.id } });
    expect(fresh).toMatchObject({ category: "pets", free: true, wants: null, status: "ACTIVE" });
    expect((await t.db.offer.findUniqueOrThrow({ where: { id: offer.json().id } })).status).toBe("REJECTED");
  });
});
