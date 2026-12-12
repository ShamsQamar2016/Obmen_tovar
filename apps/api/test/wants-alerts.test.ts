import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { SearchAlerts, titleStems } from "../src/services/alerts";
import type { NotifyEvent } from "../src/telegram/notifier";
import { TelegramNotifier } from "../src/telegram/telegram-notifier";
import { setupTestApp } from "./helpers";

describe("«Нимага алмашаман» бўйича хабар", () => {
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
  const later = () => new Date(Date.now() + 6 * 60_000);

  it("номдан маъноли сўз илдизлари: кирилл ва лотинда, умумий сўзларсиз", () => {
    const st = titleStems(["Янги велосипед Stels", "Новый велосипед"]);
    expect(st).toEqual(expect.arrayContaining(["велоси", "velosi", "stels"]));
    expect(st).not.toContain("янги");
    expect(st).not.toContain("новый");
  });

  it("велосипед исташини ёзганга велосипед чиқса — хабар; эгасига, Telegram'сизга ва бошқа нарса учун — йўқ", async () => {
    const seller = await t.login("Ali");
    const fan = await t.login("Vali");
    const noTg = await t.login("Sami");
    const other = await t.login("Gani");
    await t.db.user.update({ where: { id: fan.id }, data: { telegramId: 7101n } });
    await t.db.user.update({ where: { id: seller.id }, data: { telegramId: 7102n } });
    await t.db.user.update({ where: { id: other.id }, data: { telegramId: 7103n } });

    const mine = await t.createItem(fan.auth, "Ноутбук Acer", { wants: "Велосипедга алмашаман" });
    await t.createItem(noTg.auth, "Ўйинчоқ", { wants: "велосипед" });
    await t.createItem(other.auth, "Китоблар", { wants: "самокат" });
    await t.createItem(seller.auth, "Дазмол", { wants: "велосипед" }); // сотувчининг ўзи
    await t.db.item.updateMany({ data: { alertState: 1 } });

    const bike = await t.createItem(seller.auth, "Болалар велосипеди");
    const ev = await new SearchAlerts({ db: t.db, now: later }).sweep();
    expect(ev).toHaveLength(1);
    const e = ev[0] as Extract<NotifyEvent, { type: "wants_match" }>;
    expect(e.type).toBe("wants_match");
    expect(e.user.id).toBe(fan.id);
    expect(e.item.id).toBe(bike.id);
    expect(e.mine.id).toBe(mine.id);

    const out = new TelegramNotifier({} as never, t.cfg).build(e);
    expect(out[0].text).toContain("Ноутбук Acer");
    expect(out[0].text).toContain("Велосипедга алмашаман");
    expect(out[0].text).toContain("Болалар велосипеди");
  });

  it("сақланган қидирув ҳам мос келса — битта хабар; бир эълон бўйича кунига 3 тадан ортиқ эмас", async () => {
    const seller = await t.login("Ali");
    const fan = await t.login("Vali");
    await t.db.user.update({ where: { id: fan.id }, data: { telegramId: 7201n } });
    await t.createItem(fan.auth, "Ноутбук", { wants: "китоб" });
    await t.app.inject({ method: "POST", url: "/me/searches", headers: fan.auth, payload: { q: "китоб" } });
    await t.db.item.updateMany({ data: { alertState: 1 } });
    await t.createItem(seller.auth, "Китоб: Ўткан кунлар");
    let ev = await new SearchAlerts({ db: t.db, now: later }).sweep();
    expect(ev.map((x) => x.type)).toEqual(["search_match"]);

    await t.db.savedSearch.deleteMany();
    for (let i = 0; i < 5; i++) await t.createItem(seller.auth, `Китоблар тўплами ${i}`);
    ev = await new SearchAlerts({ db: t.db, now: later }).sweep();
    expect(ev.filter((x) => x.type === "wants_match")).toHaveLength(3);
  });
});
