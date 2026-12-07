import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { AUTO_COMPLETE_DAYS } from "@obmen/shared";
import { loadConfig } from "../src/config";
import { processTradeTimeouts } from "../src/services/trade-timeouts";
import type { NotifyEvent } from "../src/telegram/notifier";
import { TelegramNotifier } from "../src/telegram/telegram-notifier";
import { setupTestApp } from "./helpers";

let t: Awaited<ReturnType<typeof setupTestApp>>;
const DAY = 86_400_000;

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

async function acceptedDeal() {
  const a = await t.login("Эгаси");
  const b = await t.login("Таклифчи");
  const target = await t.createItem(a.auth, "Велосипед");
  const offered = await t.createItem(b.auth, "Соат");
  const o = (await t.app.inject({ method: "POST", url: "/offers", headers: b.auth, payload: { targetItemId: target.id, offeredItemId: offered.id } })).json();
  await t.app.inject({ method: "POST", url: `/offers/${o.id}/accept`, headers: a.auth });
  return { a, b, o, target, offered };
}
const later = (from: Date, days: number, hours = 0) => new Date(from.getTime() + days * DAY + hours * 3_600_000);
const types = (evs: NotifyEvent[]) => evs.map((e) => e.type);

describe("Осилиб қолган келишувлар", () => {
  it("бир томон тасдиқлаб, иккинчиси жим турса: эслатмалар, кейин ўзи якунланади", async () => {
    const { a, b, o, target, offered } = await acceptedDeal();
    const conf = await t.app.inject({ method: "POST", url: `/offers/${o.id}/confirm`, headers: b.auth });
    expect(conf.json().autoCompleteAt).toBeTruthy();
    const start = (await t.db.offer.findUniqueOrThrow({ where: { id: o.id } })).firstConfirmedAt!;

    expect(await processTradeTimeouts(t.db, later(start, 0, 12))).toEqual([]);

    // 1-кун: жим турган томонга (a) эслатма, бир марта.
    const r1 = await processTradeTimeouts(t.db, later(start, 1, 1));
    expect(types(r1)).toEqual(["trade_reminder"]);
    expect(r1[0].type === "trade_reminder" && r1[0].to.id).toBe(a.id);
    expect(await processTradeTimeouts(t.db, later(start, 1, 2))).toEqual([]);

    // Муддат ўтди, лекин сўнгги эслатмадан бери бир кун ўтмаган бўлса — ҳали якунланмайди.
    await t.db.offer.update({ where: { id: o.id }, data: { remindedAt: later(start, AUTO_COMPLETE_DAYS, -2) } });
    expect(await processTradeTimeouts(t.db, later(start, AUTO_COMPLETE_DAYS))).toEqual([]);

    const done = await processTradeTimeouts(t.db, later(start, AUTO_COMPLETE_DAYS + 1));
    expect(types(done)).toEqual(["trade_completed"]);
    expect(done[0].type === "trade_completed" && done[0].auto).toBe(true);
    const offer = await t.db.offer.findUniqueOrThrow({ where: { id: o.id } });
    expect(offer.status).toBe("COMPLETED");
    expect((await t.db.item.findUniqueOrThrow({ where: { id: target.id } })).ownerId).toBe(b.id);
    expect((await t.db.item.findUniqueOrThrow({ where: { id: offered.id } })).ownerId).toBe(a.id);
    expect(await t.db.trade.count({ where: { offerId: o.id } })).toBe(1);
  });

  it("бекор қилинган ёки иккаласи тасдиқлаган келишувга тегилмайди", async () => {
    const { a, b, o } = await acceptedDeal();
    await t.app.inject({ method: "POST", url: `/offers/${o.id}/confirm`, headers: b.auth });
    await t.app.inject({ method: "POST", url: `/offers/${o.id}/cancel`, headers: a.auth });
    expect(await processTradeTimeouts(t.db, later(new Date(), 30))).toEqual([]);
    expect((await t.db.offer.findUniqueOrThrow({ where: { id: o.id } })).status).toBe("CANCELLED");
  });

  it("ҳеч ким тасдиқламаса: иккаласига эслатма, ўзи якунланмайди", async () => {
    const { o } = await acceptedDeal();
    const accepted = (await t.db.offer.findUniqueOrThrow({ where: { id: o.id } })).acceptedAt!;
    expect(await processTradeTimeouts(t.db, later(accepted, 2))).toEqual([]);
    const r = await processTradeTimeouts(t.db, later(accepted, 3, 1));
    expect(types(r)).toEqual(["trade_reminder", "trade_reminder"]);
    expect(await processTradeTimeouts(t.db, later(accepted, 60))).toHaveLength(2);
    expect(await processTradeTimeouts(t.db, later(accepted, 90))).toEqual([]);
    expect((await t.db.offer.findUniqueOrThrow({ where: { id: o.id } })).status).toBe("ACCEPTED");
  });

  it("Telegram матнлари: муддат санаси ва «ўзи якунланди» изоҳи", async () => {
    const { b, o } = await acceptedDeal();
    await t.app.inject({ method: "POST", url: `/offers/${o.id}/confirm`, headers: b.auth });
    const start = (await t.db.offer.findUniqueOrThrow({ where: { id: o.id } })).firstConfirmedAt!;
    const n = new TelegramNotifier({} as never, loadConfig({ JWT_SECRET: "x".repeat(32), PUBLIC_WEB_URL: "https://obmen.uz" }));
    const [rem] = await processTradeTimeouts(t.db, later(start, 1, 1));
    const [out] = n.build(rem);
    expect(out.text).toContain("Эслатма");
    expect(out.text).toContain("ўзи якунланади");
    await t.db.offer.update({ where: { id: o.id }, data: { remindedAt: start } });
    const [done] = await processTradeTimeouts(t.db, later(start, AUTO_COMPLETE_DAYS + 1));
    const outs = n.build(done);
    expect(outs).toHaveLength(2);
    expect(outs[0].text).toContain("ўзи якунланди");
  });
});
