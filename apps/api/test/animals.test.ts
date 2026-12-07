import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { looksLikeLiveAnimal as a } from "../src/lib/animals";
import { setupTestApp } from "./helpers";

describe("looksLikeLiveAnimal", () => {
  it("тирик жониворни топади", () => {
    for (const t of ["Мушук поти", "Кучукча берамиз", "Товуқлар", "Mushukcha", "Xo'roz", "Котёнок британец", "Щенок", "Попугай волнистый", "Kitten", "Ит сотилади", "Хомяк"]) {
      expect(a(t), t).toBe(true);
    }
    expect(a("Ёқимли ҳайвон", "Мушук поти ёши 3 да")).toBe(true);
  });
  it("жонивор учун нарса ва маҳсулотларга тегмайди", () => {
    for (const t of ["Мушук учун озуқа", "Кучук қафаси", "Попугай учун клетка", "Котик игрушка", "Dog toy", "Сигир сути", "Товуқ тухуми", "Аквариум"]) {
      expect(a(t), t).toBe(false);
    }
  });
  it("ўхшаш сўзларга тегмайди", () => {
    for (const t of ["Ноутбук", "Итальян туфли", "Котел газовый", "Коттедж", "Catalog of books", "Dogma book", "Китоб", "Кошелёк"]) {
      expect(a(t), t).toBe(false);
    }
  });
});

describe("тирик жонивор эълонлари", () => {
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

  it("жойлаб ҳам, таҳрирлаб ҳам бўлмайди; жонивор учун нарса бўлади", async () => {
    const a = await t.login("Ali");
    const r = await t.app.inject({
      method: "POST",
      url: "/items",
      headers: a.auth,
      payload: { title: "Мушук поти", description: "Ёши 3 да", category: "other", city: "tashkent_city" },
    });
    expect(r.statusCode).toBe(400);
    expect(r.json().error.code).toBe("live_animal");
    const ok = await t.createItem(a.auth, "Мушук учун уйча");
    const e = await t.app.inject({ method: "PATCH", url: `/items/${ok.id}`, headers: a.auth, payload: { title: "Кучукча", description: "2 ойлик" } });
    expect(e.statusCode).toBe(400);
  });
});
