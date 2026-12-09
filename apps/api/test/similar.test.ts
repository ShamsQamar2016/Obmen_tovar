import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { rankSimilar, stems } from "../src/services/similar";
import { setupTestApp } from "./helpers";

describe("ўхшаш эълонлар: сўз ўзаклари", () => {
  it("кирилл/лотин, кўплик ва рус/ўзбек шакллари бир хил ўзакка тушади", () => {
    const a = stems("Авто шина R15");
    expect([...stems("avto shinalar")]).toEqual(expect.arrayContaining([...a].filter((s) => s !== "r15")));
    expect(stems("Шины зимние").has("shin")).toBe(true);
    expect(stems("Tires").has([...stems("tire")][0])).toBe(true);
    expect(stems("Телефон").has([...stems("Televizor")][0])).toBe(false);
  });

  it("тоифа ва умумий сўзлар бўйича саралайди, мос келмаганларини ташлайди", () => {
    const now = Date.now();
    const mk = (id: string, title: string, category: string, translations: unknown = null) => ({
      id, title, category, city: "tashkent_city", createdAt: new Date(now), translations,
    });
    const item = mk("x", "Авто шина R15", "transport");
    const res = rankSimilar(
      item,
      [
        mk("bike", "Велосипед", "transport"),
        mk("tire", "Шины зимние", "transport"),
        mk("tire2", "Kolesa", "other", { en: { title: "Car tires" }, uz: { title: "Авто шиналар" } }),
        mk("pot", "Қозон", "home"),
      ],
      10,
      now,
    );
    expect(res.map((r) => r.id)).toEqual(["tire2", "tire", "bike"]);
  });
});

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

describe("GET /items/:id/similar", () => {
  it("бошқаларнинг фаол эълонлари; ўзиники ва яширилганлари йўқ", async () => {
    const a = await t.login("Ali");
    const b = await t.login("Bobur");
    const item = await t.createItem(a.auth, "Авто шина", { category: "transport" });
    await t.createItem(a.auth, "Шина R16", { category: "transport" });
    const other = await t.createItem(b.auth, "Шины зимние", { category: "transport" });
    const hidden = await t.createItem(b.auth, "Шина эски", { category: "transport" });
    await t.app.inject({ method: "PATCH", url: `/items/${hidden.id}`, headers: b.auth, payload: { status: "HIDDEN" } });
    await t.createItem(b.auth, "Қозон", { category: "home" });

    const r = await t.app.inject({ method: "GET", url: `/items/${item.id}/similar` });
    expect(r.statusCode).toBe(200);
    expect(r.json().map((i: { id: string }) => i.id)).toEqual([other.id]);
    expect((await t.app.inject({ method: "GET", url: "/items/nope/similar" })).statusCode).toBe(404);
  });
});
