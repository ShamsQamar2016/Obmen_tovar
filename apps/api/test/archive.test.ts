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

describe("Архивни тозалаш", () => {
  it("танланган ёпилган таклифлар фақат ўчирган томонда йўқолади, фаоллари ўчмайди", async () => {
    const a = await t.login("Сотувчи");
    const b = await t.login("Харидор");
    const target = await t.createItem(a.auth, "Велосипед");
    const [x, y, z] = [await t.createItem(b.auth, "Соат"), await t.createItem(b.auth, "Китоб"), await t.createItem(b.auth, "Лампа")];
    const offer = async (id: string) =>
      (await t.app.inject({ method: "POST", url: "/offers", headers: b.auth, payload: { targetItemId: target.id, offeredItemId: id } })).json();
    const o1 = await offer(x.id);
    const o2 = await offer(y.id);
    const o3 = await offer(z.id);
    await t.app.inject({ method: "POST", url: `/offers/${o1.id}/reject`, headers: a.auth });
    await t.app.inject({ method: "POST", url: `/offers/${o2.id}/cancel`, headers: b.auth });

    const list = async (auth: Record<string, string>) =>
      ((await t.app.inject({ method: "GET", url: "/offers", headers: auth })).json() as { id: string }[]).map((o) => o.id).sort();

    // Бегона таклиф ва фаол таклиф (o3) ҳисобга олинмайди.
    const r = await t.app.inject({ method: "POST", url: "/offers/hide", headers: b.auth, payload: { ids: [o1.id, o2.id, o3.id, "begona"] } });
    expect(r.json()).toEqual({ hidden: 2 });
    expect(await list(b.auth)).toEqual([o3.id]);
    // Иккинчи томонда ҳаммаси жойида.
    expect(await list(a.auth)).toEqual([o1.id, o2.id, o3.id].sort());
    // Таклиф саҳифаси ҳавола орқали очилаверади.
    expect((await t.app.inject({ method: "GET", url: `/offers/${o1.id}`, headers: b.auth })).statusCode).toBe(200);
    // Бошқа одам бировнинг таклифини яшира олмайди.
    const c = await t.login("Бегона");
    expect((await t.app.inject({ method: "POST", url: "/offers/hide", headers: c.auth, payload: { ids: [o1.id] } })).json()).toEqual({ hidden: 0 });
    expect((await t.app.inject({ method: "POST", url: "/offers/hide", headers: b.auth, payload: { ids: [] } })).statusCode).toBe(400);
  });
});
