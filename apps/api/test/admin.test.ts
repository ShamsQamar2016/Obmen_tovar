import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { setupTestApp } from "./helpers";

let t: Awaited<ReturnType<typeof setupTestApp>>;
const ADMIN_TG = 999001n;

beforeAll(async () => {
  t = await setupTestApp({ env: { ADMIN_TELEGRAM_IDS: `${ADMIN_TG}, 123` } });
});
afterAll(async () => {
  await t.app.close();
  await t.db.$disconnect();
});
beforeEach(async () => {
  await t.db.$executeRawUnsafe('TRUNCATE "Report", "Review" CASCADE');
  await t.reset();
});

const req = (method: "GET" | "POST" | "DELETE" | "PATCH", url: string, auth: Record<string, string>, payload?: object) =>
  t.app.inject({ method, url, headers: auth, payload });

async function admin() {
  const a = await t.login("Админ");
  await t.db.user.update({ where: { id: a.id }, data: { telegramId: ADMIN_TG } });
  return a;
}
const wait = () => new Promise((r) => setTimeout(r, 30));

describe("админ ҳуқуқи", () => {
  it("рўйхатдаги Telegram ID админ, бошқалар админ йўлларига киролмайди", async () => {
    const a = await admin();
    const u = await t.login("Оддий");
    expect((await req("GET", "/me", a.auth)).json().isAdmin).toBe(true);
    expect((await req("GET", "/me", u.auth)).json().isAdmin).toBe(false);
    expect((await req("GET", "/admin/stats", u.auth)).statusCode).toBe(403);
    expect((await t.app.inject({ method: "GET", url: "/admin/stats" })).statusCode).toBe(401);
    const s = await req("GET", "/admin/stats", a.auth);
    expect(s.statusCode).toBe(200);
    expect(s.json()).toMatchObject({ users: 2, openReports: 0 });
  });
});

describe("шикоятлар", () => {
  it("эълон устидан шикоят админга боради, такрори янгиланади, ўзига шикоят йўқ", async () => {
    const a = await admin();
    const owner = await t.login("Сотувчи");
    const r = await t.login("Харидор");
    const item = await t.createItem(owner.auth, "Шубҳали буюм");

    const res = await req("POST", "/reports", r.auth, { itemId: item.id, reason: "FRAUD", text: "Пулни олдиндан сўраяпти" });
    expect(res.statusCode).toBe(201);
    await wait();
    const ev = t.notifier.events.find((e) => e.type === "report_new");
    expect(ev && ev.type === "report_new" && ev.admins.map((x) => x.id)).toEqual([a.id]);

    expect((await req("POST", "/reports", r.auth, { itemId: item.id, reason: "SPAM" })).statusCode).toBe(200);
    expect((await req("POST", "/reports", owner.auth, { itemId: item.id, reason: "SPAM" })).statusCode).toBe(409);
    expect((await req("POST", "/reports", r.auth, { reason: "SPAM" })).statusCode).toBe(400);

    const list = (await req("GET", "/admin/reports", a.auth)).json();
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ reason: "SPAM", item: { id: item.id }, target: { id: owner.id }, reporter: { id: r.id } });

    expect((await req("POST", `/admin/reports/${list[0].id}/resolve`, a.auth)).statusCode).toBe(200);
    expect((await req("GET", "/admin/reports", a.auth)).json()).toHaveLength(0);
    expect((await req("GET", "/admin/reports?status=RESOLVED", a.auth)).json()).toHaveLength(1);
  });
});

describe("эълонни олиб ташлаш", () => {
  it("эълон ҳаммадан яширилади, очиқ таклифлар ва келишилган алмашув бекор бўлади", async () => {
    const a = await admin();
    const owner = await t.login("Эга");
    const b = await t.login("Бобур");
    const c = await t.login("Ситора");
    const bad = await t.createItem(owner.auth, "Тақиқланган буюм");
    const bItem = await t.createItem(b.auth, "Китоб");
    const cItem = await t.createItem(c.auth, "Ручка");
    // С таклиф берган (кутмоқда), Б ҳам таклиф берди ва эга Б'никини қабул қилди.
    const o2 = (await req("POST", "/offers", c.auth, { targetItemId: bad.id, offeredItemId: cItem.id })).json();
    const o1 = (await req("POST", "/offers", b.auth, { targetItemId: bad.id, offeredItemId: bItem.id })).json();
    await req("POST", `/offers/${o1.id}/accept`, owner.auth);
    t.notifier.clear();

    expect((await req("POST", `/admin/items/${bad.id}/remove`, a.auth)).statusCode).toBe(200);
    await wait();
    expect((await t.app.inject({ method: "GET", url: `/items/${bad.id}` })).statusCode).toBe(404);
    expect((await req("GET", `/items/${bad.id}`, b.auth)).statusCode).toBe(404);
    expect((await req("GET", `/items/${bad.id}`, owner.auth)).json().status).toBe("REMOVED");
    expect((await req("GET", `/items/${bad.id}`, a.auth)).statusCode).toBe(200);
    expect((await req("PATCH", `/items/${bad.id}`, owner.auth, { status: "ACTIVE" })).statusCode).toBe(403);

    // Алмашув бекор, Бобурнинг китоби яна бўш.
    expect((await req("GET", `/offers/${o1.id}`, b.auth)).json().status).toBe("CANCELLED");
    expect((await req("GET", `/items/${bItem.id}`, b.auth)).json().status).toBe("ACTIVE");
    expect((await req("GET", `/offers/${o2.id}`, c.auth)).json().status).toBe("REJECTED");
    const types = t.notifier.events.map((e) => e.type);
    expect(types).toContain("offer_moderated");
    expect(types).toContain("item_removed");

    expect((await req("POST", `/admin/items/${bad.id}/restore`, a.auth)).statusCode).toBe(200);
    expect((await req("GET", `/items/${bad.id}`, owner.auth)).json().status).toBe("HIDDEN");
  });
});

describe("блоклаш", () => {
  it("блокланган кира олмайди, эълонлари ва профили кўринмайди; блокдан чиқса тикланади", async () => {
    const a = await admin();
    const u = await t.login("Қоидабузар");
    await t.createItem(u.auth, "Спам буюм");
    expect((await t.app.inject({ method: "GET", url: "/items" })).json().items).toHaveLength(1);

    expect((await req("POST", `/admin/users/${a.id}/block`, a.auth, { blocked: true })).statusCode).toBe(400);
    expect((await req("POST", `/admin/users/${u.id}/block`, a.auth, { blocked: true })).statusCode).toBe(200);

    const me = await req("GET", "/me", u.auth);
    expect(me.statusCode).toBe(403);
    expect(me.json().error.code).toBe("user_blocked");
    expect((await t.app.inject({ method: "POST", url: "/auth/dev", payload: { name: "Қоидабузар" } })).statusCode).toBe(403);
    expect((await t.app.inject({ method: "GET", url: "/items" })).json().items).toHaveLength(0);
    expect((await t.app.inject({ method: "GET", url: `/users/${u.id}` })).statusCode).toBe(404);
    expect((await req("GET", "/admin/users?blocked=1", a.auth)).json().map((x: { id: string }) => x.id)).toEqual([u.id]);

    expect((await req("POST", `/admin/users/${u.id}/block`, a.auth, { blocked: false })).statusCode).toBe(200);
    expect((await req("GET", "/me", u.auth)).statusCode).toBe(200);
    // Эълонлари яширилган ҳолда қолади — эгаси ўзи қайта ёқади.
    expect((await req("GET", "/me/items", u.auth)).json()[0].status).toBe("HIDDEN");
  });

  it("фойдаланувчиларни исм ёки username бўйича қидиради", async () => {
    const a = await admin();
    await t.login("Алишер Навоий");
    await t.login("Бобур");
    const r = (await req("GET", `/admin/users?q=${encodeURIComponent("алишер")}`, a.auth)).json();
    expect(r.map((x: { name: string }) => x.name)).toEqual(["Алишер Навоий"]);
  });
});

describe("админ кирганда огоҳлантириш", () => {
  it("админ кирса унга хабар (усул, қурилма, IP), оддий фойдаланувчига — йўқ", async () => {
    const reg = (email: string) =>
      t.app.inject({ method: "POST", url: "/auth/register", payload: { name: "Синов", email, password: "parol12345" } });
    const login = (email: string) =>
      t.app.inject({
        method: "POST",
        url: "/auth/login",
        payload: { email, password: "parol12345" },
        headers: { "user-agent": "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36" },
      });
    const a = (await reg("boss@example.uz")).json();
    await reg("oddiy@example.uz");
    await t.db.user.update({ where: { id: a.user.id }, data: { telegramId: ADMIN_TG } });
    t.notifier.clear();

    expect((await login("oddiy@example.uz")).statusCode).toBe(200);
    await wait();
    expect(t.notifier.events.filter((e) => e.type === "admin_login")).toHaveLength(0);

    expect((await login("boss@example.uz")).statusCode).toBe(200);
    await wait();
    const ev = t.notifier.events.find((e) => e.type === "admin_login");
    expect(ev && ev.type === "admin_login" && { id: ev.user.id, method: ev.method, device: ev.device }).toEqual({
      id: a.user.id,
      method: "password",
      device: "Android · Chrome",
    });
  });
});
