import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { matchesSearch, SearchAlerts } from "../src/services/alerts";
import type { NotifyEvent } from "../src/telegram/notifier";
import { TelegramNotifier } from "../src/telegram/telegram-notifier";
import { setupTestApp } from "./helpers";

describe("«Хабар бер» — сақланган қидирувлар", () => {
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
    await t.db.savedSearch.deleteMany();
  });

  const save = (auth: Record<string, string>, payload: object) => t.app.inject({ method: "POST", url: "/me/searches", headers: auth, payload });
  const later = () => new Date(Date.now() + 6 * 60_000);

  it("мослик: сўз кирилл/лотин фарқсиз, тоифа, ҳудуд ва «текин» фильтри", () => {
    const it0 = { title: "Bolalar velosipedi", description: "", wants: null, category: "kids", city: "tashkent_city", free: false };
    expect(matchesSearch({ q: "велосипед", category: null, cities: [], free: false }, it0)).toBe(true);
    expect(matchesSearch({ q: "велосипед", category: "transport", cities: [], free: false }, it0)).toBe(false);
    expect(matchesSearch({ q: "", category: "kids", cities: ["samarkand"], free: false }, it0)).toBe(false);
    expect(matchesSearch({ q: "", category: null, cities: [], free: true }, it0)).toBe(false);
    expect(matchesSearch({ q: "самокат", category: null, cities: [], free: false }, it0)).toBe(false);
  });

  it("сақлаш, рўйхат, такрорлаш мумкин эмас, ўчириш; бегонаники ўчмайди", async () => {
    const a = await t.login("Ali");
    const b = await t.login("Vali");
    const r = await save(a.auth, { q: "Велосипед", category: "transport", cities: ["tashkent_city"] });
    expect(r.statusCode, r.body).toBe(201);
    expect((await save(a.auth, { q: "велосипед", category: "transport", cities: ["tashkent_city"] })).statusCode).toBe(409);
    const list = (await t.app.inject({ url: "/me/searches", headers: a.auth })).json();
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ q: "Велосипед", category: "transport", cities: ["tashkent_city"], free: false });
    expect((await t.app.inject({ method: "DELETE", url: `/me/searches/${list[0].id}`, headers: b.auth })).statusCode).toBe(404);
    expect((await t.app.inject({ method: "DELETE", url: `/me/searches/${list[0].id}`, headers: a.auth })).statusCode).toBe(200);
    expect((await t.app.inject({ url: "/me/searches" })).statusCode).toBe(401);
  });

  it("янги мос эълон чиқса, Telegram'и уланганга бир марта хабар; эгасининг ўзига ва эски эълонлар ҳақида йўқ", async () => {
    const owner = await t.login("Ali");
    const fan = await t.login("Vali");
    const noTg = await t.login("Sami");
    await t.db.user.update({ where: { id: fan.id }, data: { telegramId: 7001n } });
    await t.db.user.update({ where: { id: owner.id }, data: { telegramId: 7002n } });
    await save(fan.auth, { q: "velosiped" });
    await save(fan.auth, { q: "", category: "other" }); // иккинчи мос қидирув — барибир битта хабар
    await save(owner.auth, { q: "velosiped" });
    await save(noTg.auth, { q: "velosiped" });

    const old = await t.createItem(owner.auth, "Эски велосипед");
    await t.db.item.update({ where: { id: old.id }, data: { alertState: 1 } });
    const bike = await t.createItem(owner.auth, "Велосипед Stels");
    await t.createItem(owner.auth, "Чойнак", { category: "home" });

    const now = new Date();
    const al = new SearchAlerts({ db: t.db, now: () => now });
    expect(await al.sweep()).toEqual([]); // 5 дақиқа ҳали ўтмади
    const ev = await new SearchAlerts({ db: t.db, now: later }).sweep();
    expect(ev).toHaveLength(1);
    const e = ev[0] as Extract<NotifyEvent, { type: "search_match" }>;
    expect(e.user.id).toBe(fan.id);
    expect(e.item.id).toBe(bike.id);
    expect(await new SearchAlerts({ db: t.db, now: later }).sweep()).toEqual([]);

    const out = new TelegramNotifier({} as never, t.cfg).build(e);
    expect(out[0].text).toContain("Велосипед Stels");
    expect(out[0].text).toContain("«velosiped»");
  });

  it("бир қидирув бўйича кунига 5 тадан ортиқ хабар келмайди", async () => {
    const owner = await t.login("Ali");
    const fan = await t.login("Vali");
    await t.db.user.update({ where: { id: fan.id }, data: { telegramId: 7003n } });
    await save(fan.auth, { q: "китоб" });
    for (let i = 0; i < 7; i++) await t.createItem(owner.auth, `Китоб ${i}`);
    const ev = await new SearchAlerts({ db: t.db, now: later }).sweep();
    expect(ev).toHaveLength(5);
  });
});
