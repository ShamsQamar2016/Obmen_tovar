import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { DISTRICTS, REGIONS, districtLabel, placeLabel } from "@obmen/shared";
import { setupTestApp } from "./helpers";

describe("Туманлар рўйхати", () => {
  it("ҳар бир ҳудуд учун бор, id'лар ҳудуд ичида такрорланмайди", () => {
    for (const r of REGIONS) {
      const ids = DISTRICTS[r].map((d) => d.id);
      expect(new Set(ids).size).toBe(ids.length);
      for (const id of ids) expect(id).toMatch(/^[a-z_]+$/);
    }
    expect(DISTRICTS.tashkent_city).toHaveLength(12);
  });

  it("номи тилга қараб", () => {
    expect(placeLabel("tashkent_city", "yunusobod", "uz")).toBe("Тошкент шаҳри, Юнусобод тумани");
    expect(districtLabel("tashkent", "chirchiq_sh", "ru")).toBe("г. Чирчик");
    expect(districtLabel("fergana", "margilon_sh", "oz")).toBe("Margʻilon shahri");
    expect(districtLabel("fergana", "margilon_sh", "en")).toBe("Margʻilon city".replace("ʻ", "'"));
    expect(placeLabel("andijan", "yoq", "uz")).toBe(placeLabel("andijan", null, "uz"));
  });
});

describe("Эълоннинг тумани", () => {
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

  it("сақланади, текширилади ва фильтрда ишлайди", async () => {
    const a = await t.login("Ali");
    const yun = await t.createItem(a.auth, "Велосипед", { city: "tashkent_city", district: "yunusobod" });
    expect(yun.district).toBe("yunusobod");
    await t.createItem(a.auth, "Самокат", { city: "tashkent_city", district: "chilonzor" });
    await t.createItem(a.auth, "Китоб", { city: "tashkent_city" });

    const bad = await t.app.inject({
      method: "POST",
      url: "/items",
      headers: a.auth,
      payload: { title: "Стол", category: "other", city: "andijan", district: "yunusobod" },
    });
    expect(bad.statusCode).toBe(400);
    expect(bad.json().error.code).toBe("bad_district");

    const list = await t.app.inject({ url: "/items?city=tashkent_city&district=yunusobod" });
    expect(list.json().items.map((i: { title: string }) => i.title)).toEqual(["Велосипед"]);
    const two = await t.app.inject({ url: "/items?city=tashkent_city&district=yunusobod,chilonzor" });
    expect(two.json().items).toHaveLength(2);
    // Бир ҳудудда туман танланган, иккинчисида йўқ — иккинчиси бутунлай.
    await t.createItem(a.auth, "Стул", { city: "andijan" });
    const many = await t.app.inject({ url: "/items?city=tashkent_city,andijan&district=yunusobod" });
    expect(many.json().items.map((i: { title: string }) => i.title).sort()).toEqual(["Велосипед", "Стул"]);
    // Ҳудудга тегишли бўлмаган туман эътиборга олинмайди.
    const other = await t.app.inject({ url: "/items?city=andijan&district=yunusobod" });
    expect(other.json().items).toHaveLength(1);
  });

  it("ҳудуд ўзгарса, эски туман ўчади", async () => {
    const a = await t.login("Ali");
    const it1 = await t.createItem(a.auth, "Велосипед", { city: "tashkent_city", district: "yunusobod" });
    const same = await t.app.inject({ method: "PATCH", url: `/items/${it1.id}`, headers: a.auth, payload: { title: "Велосипед катта" } });
    expect(same.json().district).toBe("yunusobod");
    const moved = await t.app.inject({ method: "PATCH", url: `/items/${it1.id}`, headers: a.auth, payload: { city: "andijan" } });
    expect(moved.json()).toMatchObject({ city: "andijan", district: null });
    const set = await t.app.inject({ method: "PATCH", url: `/items/${it1.id}`, headers: a.auth, payload: { district: "asaka" } });
    expect(set.json().district).toBe("asaka");
    const wrong = await t.app.inject({ method: "PATCH", url: `/items/${it1.id}`, headers: a.auth, payload: { district: "chilonzor" } });
    expect(wrong.statusCode).toBe(400);
  });
});
