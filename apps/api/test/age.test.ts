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

describe("16 ёш тасдиғи", () => {
  it("тасдиқламагунча эълон қўйиб ҳам, таклиф юбориб ҳам бўлмайди; тасдиқлагач бўлади", async () => {
    const seller = await t.login("Сотувчи");
    const target = await t.createItem(seller.auth, "Велосипед");

    const r = await t.app.inject({ method: "POST", url: "/auth/dev", payload: { name: "Янги" } });
    const auth = { authorization: `Bearer ${r.json().token}` };
    expect(r.json().user.ageConfirmed).toBe(false);

    const item = { title: "Соат", description: "Яхши соат", category: "other", city: "tashkent_city" };
    const denied = await t.app.inject({ method: "POST", url: "/items", headers: auth, payload: item });
    expect(denied.statusCode).toBe(403);
    expect(denied.json().error.message).toContain("16");

    // Ўзгармаган буюм билан таклиф ҳам ўтмайди (бошқа фойдаланувчиники бўлса ҳам, ёш аввал текширилади).
    const offer = await t.app.inject({ method: "POST", url: "/offers", headers: auth, payload: { targetItemId: target.id, offeredItemId: target.id } });
    expect(offer.statusCode).toBe(403);

    const me = await t.app.inject({ method: "PATCH", url: "/me", headers: auth, payload: { ageConfirmed: true } });
    expect(me.json().ageConfirmed).toBe(true);
    const first = (await t.db.user.findFirstOrThrow({ where: { name: "Янги" } })).ageConfirmedAt;
    // Қайта юборилса, биринчи тасдиқ вақти ўзгармайди.
    await t.app.inject({ method: "PATCH", url: "/me", headers: auth, payload: { ageConfirmed: true } });
    expect((await t.db.user.findFirstOrThrow({ where: { name: "Янги" } })).ageConfirmedAt).toEqual(first);

    const ok = await t.app.inject({ method: "POST", url: "/items", headers: auth, payload: item });
    expect(ok.statusCode).toBe(201);
    // false юбориб тасдиқни бекор қилиб бўлмайди.
    expect((await t.app.inject({ method: "PATCH", url: "/me", headers: auth, payload: { ageConfirmed: false } })).statusCode).toBe(400);
  });
});
