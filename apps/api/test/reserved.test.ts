import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { setupTestApp } from "./helpers";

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

describe("Бекор қилинган келишув", () => {
  it("яширин буюм таклиф қилинган бўлса, келишув бекор бўлгач яна яширин қолади", async () => {
    const a = await t.login("Эгаси");
    const b = await t.login("Таклифчи");
    const target = await t.createItem(a.auth, "Велосипед");
    const hidden = await t.createItem(b.auth, "Яширин соат");
    const shown = await t.createItem(b.auth, "Очиқ китоб");
    await t.app.inject({ method: "PATCH", url: `/items/${hidden.id}`, headers: b.auth, payload: { status: "HIDDEN" } });

    const offer = async (id: string) =>
      (await t.app.inject({ method: "POST", url: "/offers", headers: b.auth, payload: { targetItemId: target.id, offeredItemId: id } })).json();
    const status = async (id: string) => (await t.db.item.findUniqueOrThrow({ where: { id } })).status;

    // 1) Яширин буюм: қабул → банд → бекор → яна яширин.
    const o1 = await offer(hidden.id);
    expect((await t.app.inject({ method: "POST", url: `/offers/${o1.id}/accept`, headers: a.auth })).statusCode).toBe(200);
    expect(await status(hidden.id)).toBe("RESERVED");
    expect((await t.app.inject({ method: "POST", url: `/offers/${o1.id}/cancel`, headers: a.auth })).statusCode).toBe(200);
    expect(await status(hidden.id)).toBe("HIDDEN");
    expect(await status(target.id)).toBe("ACTIVE");

    // 2) Очиқ буюм: бекордан кейин яна очиқ.
    const o2 = await offer(shown.id);
    await t.app.inject({ method: "POST", url: `/offers/${o2.id}/accept`, headers: a.auth });
    await t.app.inject({ method: "POST", url: `/offers/${o2.id}/cancel`, headers: b.auth });
    expect(await status(shown.id)).toBe("ACTIVE");
    expect(await status(target.id)).toBe("ACTIVE");
  });
});
