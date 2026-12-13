import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { closedReasonText, offerStatusKey } from "@obmen/shared";
import { setupTestApp } from "./helpers";

describe("Тизим ўзи ёпган таклиф: сабаб сақланади", () => {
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

  const offer = (auth: Record<string, string>, targetItemId: string, offeredItemId: string) =>
    t.app.inject({ method: "POST", url: "/offers", headers: auth, payload: { targetItemId, offeredItemId } }).then((r) => r.json());

  it("бошқа таклиф қабул қилинса — «Ёпилган», рад этилган эмас; эгаси ўзи рад этса — сабаб йўқ", async () => {
    const a = await t.login("Ali");
    const b = await t.login("Vali");
    const c = await t.login("Soli");
    const phone = await t.createItem(a.auth, "Смартфон");
    const bOffer = await offer(b.auth, phone.id, (await t.createItem(b.auth, "Курица ўйинчоқ")).id);
    const cOffer = await offer(c.auth, phone.id, (await t.createItem(c.auth, "Китоб")).id);
    await t.app.inject({ method: "POST", url: `/offers/${cOffer.id}/accept`, headers: a.auth });

    const closed = (await t.app.inject({ url: `/offers/${bOffer.id}`, headers: b.auth })).json();
    expect(closed).toMatchObject({ status: "REJECTED", closeReason: "traded" });
    expect(offerStatusKey(closed)).toBe("offerStatus.CLOSED");
    expect(closedReasonText(closed, "uz")).toBe("«Смартфон» бошқа алмашувга келишилгани учун бу таклиф ўзи ёпилди. Ҳеч ким рад этмади, буюмингиз ўзингизда.");

    const d = await t.login("Doni");
    const lamp = await t.createItem(a.auth, "Чироқ");
    const dOffer = await offer(d.auth, lamp.id, (await t.createItem(d.auth, "Стул")).id);
    await t.app.inject({ method: "POST", url: `/offers/${dOffer.id}/reject`, headers: a.auth });
    const rejected = (await t.app.inject({ url: `/offers/${dOffer.id}`, headers: d.auth })).json();
    expect(rejected).toMatchObject({ status: "REJECTED", closeReason: null });
    expect(offerStatusKey(rejected)).toBe("offerStatus.REJECTED");
    expect(closedReasonText(rejected, "uz")).toBeNull();
  });

  it("эгаси эълонни ўчирса — withdrawn", async () => {
    const a = await t.login("Ali");
    const b = await t.login("Vali");
    const phone = await t.createItem(a.auth, "Смартфон");
    const o = await offer(b.auth, phone.id, (await t.createItem(b.auth, "Ручка")).id);
    await t.app.inject({ method: "DELETE", url: `/items/${phone.id}`, headers: a.auth });
    const closed = (await t.app.inject({ url: `/offers/${o.id}`, headers: b.auth })).json();
    expect(closed.closeReason).toBe("withdrawn");
    expect(closedReasonText(closed, "ru")).toContain("владелец снял объявление «Смартфон»");
  });
});
