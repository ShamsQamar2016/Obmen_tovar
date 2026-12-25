import { itemPageTitle, timeAgo } from "@obmen/shared";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { AiTranslation } from "../src/services/ai";
import { leftovers } from "../src/services/translator";
import { setupTestApp } from "./helpers";

let t: Awaited<ReturnType<typeof setupTestApp>>;
beforeAll(async () => {
  t = await setupTestApp();
});
afterAll(async () => {
  await t.app.close();
  await t.db.$disconnect();
});
beforeEach(() => t.reset());

describe("майда тузатишлар", () => {
  it("эълонни кўриш кўришлар сонини оширади, лекин янгиланган санасини ўзгартирмайди", async () => {
    const a = await t.login("Ali");
    const item = await t.createItem(a.auth, "Велосипед");
    const before = await t.db.item.findUniqueOrThrow({ where: { id: item.id } });
    expect((await t.app.inject({ method: "GET", url: `/items/${item.id}` })).statusCode).toBe(200);
    const after = await t.db.item.findUniqueOrThrow({ where: { id: item.id } });
    expect(after.views).toBe(before.views + 1);
    expect(after.updatedAt).toEqual(before.updatedAt);
  });

  it("саҳифа номи эълон турига мос", () => {
    const p = { title: "Китоб", place: "Тошкент" };
    expect(itemPageTitle("swap", "uz", p)).toBe("Китоб — алмашиш, Тошкент");
    expect(itemPageTitle("free", "uz", p)).toBe("Китоб — текинга, Тошкент");
    expect(itemPageTitle("sale", "ru", p)).toBe("Китоб — продажа, Тошкент");
    expect(itemPageTitle("rent", "en", p)).toBe("Китоб — for rent, Тошкент");
  });

  it("русча вақт қисқартмаси нуқта билан", () => {
    const now = new Date("2026-12-25T12:00:00Z");
    expect(timeAgo("2026-12-24T12:00:00Z", "ru", now)).toBe("1 дн. назад");
  });

  it("таржимада асл тилида қолган сўзларни топади", () => {
    const f = (title: string) => ({ title, description: "" });
    const good = { uz: f("Тунги чироқ"), ru: f("Ночник"), en: f("Night light"), zh: f("夜灯") } as unknown as AiTranslation;
    expect(leftovers(good)).toBe(0);
    expect(leftovers({ ...good, uz: f("Чиройли люстрлы лампа") } as AiTranslation)).toBe(1);
    expect(leftovers({ ...good, en: f("Детский ночник") } as AiTranslation)).toBe(2);
  });
});
