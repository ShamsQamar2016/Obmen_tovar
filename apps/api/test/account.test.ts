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
  await t.db.$executeRawUnsafe('TRUNCATE "Report", "Review", "Favorite", "Feedback" CASCADE');
  await t.reset();
});

const req = (method: "GET" | "POST" | "DELETE", url: string, auth: Record<string, string>, payload?: object) =>
  t.app.inject({ method, url, headers: auth, payload });
const wait = () => new Promise((r) => setTimeout(r, 30));

describe("ҳисобни ўчириш", () => {
  it("тасдиқсиз ўчмайди; ўчгач маълумотлари йўқолади, шерикнинг буюми бўшайди ва унга хабар боради", async () => {
    const me = await t.login("Кетувчи");
    const b = await t.login("Бобур");
    const mine = await t.createItem(me.auth, "Велосипед");
    const bItem = await t.createItem(b.auth, "Самокат");
    expect((await t.app.inject({ method: "PUT", url: `/items/${bItem.id}/favorite`, headers: me.auth })).statusCode).toBeLessThan(300);
    const o = (await req("POST", "/offers", b.auth, { targetItemId: mine.id, offeredItemId: bItem.id })).json();
    await req("POST", `/offers/${o.id}/accept`, me.auth);
    expect((await req("GET", `/items/${bItem.id}`, b.auth)).json().status).toBe("RESERVED");
    t.notifier.clear();

    expect((await req("DELETE", "/me", me.auth)).statusCode).toBe(400);
    expect((await req("DELETE", "/me", me.auth, { confirm: true })).statusCode).toBe(204);
    await wait();

    expect(await t.db.user.findUnique({ where: { id: me.id } })).toBeNull();
    expect(await t.db.item.count({ where: { ownerId: me.id } })).toBe(0);
    expect(await t.db.favorite.count({ where: { userId: me.id } })).toBe(0);
    expect(await t.db.offer.count({ where: { id: o.id } })).toBe(0);
    expect((await req("GET", `/items/${bItem.id}`, b.auth)).json().status).toBe("ACTIVE");

    // Хабар фақат шерикка, «шерикингиз ҳисобини ўчирди» маъносида.
    const ev = t.notifier.events.find((e) => e.type === "offer_moderated");
    expect(ev && ev.type === "offer_moderated" && ev.leftUserId).toBe(me.id);

    // Эски токен билан ҳеч нарса қилиб бўлмайди.
    expect((await req("GET", "/me", me.auth)).statusCode).toBeGreaterThanOrEqual(400);
    expect((await t.app.inject({ method: "DELETE", url: "/me", payload: { confirm: true } })).statusCode).toBe(401);
  });
});
