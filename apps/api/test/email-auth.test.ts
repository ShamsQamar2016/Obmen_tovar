import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { MemoryMailer } from "../src/lib/mail";
import { hashPassword, verifyPassword } from "../src/lib/password";
import { upsertGoogleUser } from "../src/services/google";
import { setupTestApp } from "./helpers";

const mailer = new MemoryMailer();
let t: Awaited<ReturnType<typeof setupTestApp>>;

beforeAll(async () => {
  t = await setupTestApp({ mailer });
});
afterAll(async () => {
  await t.app.close();
  await t.db.$disconnect();
});
beforeEach(async () => {
  await t.reset();
  mailer.clear();
});

const post = (url: string, payload: unknown, headers: Record<string, string> = {}) =>
  t.app.inject({ method: "POST", url, payload: payload as object, headers: { "x-forwarded-for": `10.0.0.${Math.floor(Math.random() * 250)}`, ...headers } });
const register = (o: Record<string, unknown> = {}) =>
  post("/auth/register", { name: "Ali Valiyev", email: "Ali@Example.com", password: "secret-123", phone: "+998 90 123 45 67", ...o });
const linkToken = (text: string) => /token=([A-Za-z0-9_-]+)/.exec(text)![1];

describe("пароль хеши", () => {
  it("тўғри паролни танийди, нотўғрисини рад этади", async () => {
    const h = await hashPassword("parol-123");
    expect(h).toMatch(/^scrypt\$/);
    expect(h).not.toContain("parol-123");
    expect(await verifyPassword("parol-123", h)).toBe(true);
    expect(await verifyPassword("parol-124", h)).toBe(false);
    expect(await verifyPassword("x", "garbage")).toBe(false);
  });
});

describe("почта ва пароль билан рўйхатдан ўтиш", () => {
  it("ҳисоб очади, тасдиқлаш хатини юборади ва дарҳол киритади", async () => {
    const r = await register();
    expect(r.statusCode).toBe(201);
    const b = r.json();
    expect(b.user).toMatchObject({ name: "Ali Valiyev", email: "ali@example.com", emailVerified: false, hasPassword: true, phone: "+998 90 123 45 67" });
    expect(JSON.stringify(b)).not.toContain("scrypt");
    const me = await t.app.inject({ method: "GET", url: "/me", headers: { authorization: `Bearer ${b.token}` } });
    expect(me.json().id).toBe(b.user.id);

    // Хат жавобдан кейин, фонда юборилади: белгиланган вақт эмас, хатнинг ўзи кутилади (секин компьютерда ҳам тўғри ишлайди).
    await expect.poll(() => mailer.sent.length, { timeout: 3000 }).toBe(1);
    expect(mailer.sent[0].to).toBe("ali@example.com");
    expect(mailer.sent[0].text).toContain("https://obmen.example.uz/verify-email?token=");

    // Почтани тасдиқлаш; ҳавола иккинчи марта ишламайди.
    const token = linkToken(mailer.sent[0].text);
    expect((await post("/auth/email/verify", { token })).statusCode).toBe(200);
    expect((await post("/auth/email/verify", { token })).statusCode).toBe(400);
    expect((await t.db.user.findUniqueOrThrow({ where: { id: b.user.id } })).emailVerified).toBe(true);
  });

  it("бир почтага иккинчи ҳисоб очилмайди, нотўғри маълумотлар рад этилади", async () => {
    expect((await register()).statusCode).toBe(201);
    const dup = await register({ email: "  ALI@example.com " });
    expect(dup.statusCode).toBe(409);
    expect(dup.json().error.code).toBe("email_taken");
    expect((await register({ email: "not-an-email" })).statusCode).toBe(400);
    expect((await register({ email: "b@example.com", password: "short" })).statusCode).toBe(400);
    expect((await register({ email: "c@example.com", name: "A" })).statusCode).toBe(400);
  });
});

describe("почта ва пароль билан кириш", () => {
  it("тўғри пароль билан киради, нотўғриси билан йўқ", async () => {
    const id = (await register()).json().user.id;
    const ok = await post("/auth/login", { email: "ALI@example.com", password: "secret-123" });
    expect(ok.statusCode).toBe(200);
    expect(ok.json().user.id).toBe(id);

    const bad = await post("/auth/login", { email: "ali@example.com", password: "wrong-pass" });
    expect(bad.statusCode).toBe(401);
    expect(bad.json().error.code).toBe("bad_credentials");
    const none = await post("/auth/login", { email: "nobody@example.com", password: "secret-123" });
    expect(none.json().error.code).toBe("bad_credentials");
  });

  it("кўп нотўғри уринишдан кейин вақтинча блоклайди", async () => {
    await register();
    const ip = { "x-forwarded-for": "10.9.9.9" };
    for (let i = 0; i < 10; i++) {
      expect((await post("/auth/login", { email: "ali@example.com", password: `wrong-${i}` }, ip)).statusCode).toBe(401);
    }
    const blocked = await post("/auth/login", { email: "ali@example.com", password: "secret-123" }, ip);
    expect(blocked.statusCode).toBe(429);
    // Бошқа IP'дан эгаси кира олади.
    expect((await post("/auth/login", { email: "ali@example.com", password: "secret-123" })).statusCode).toBe(200);
  });

  it("Google ҳисобига пароль билан кирмоқчи бўлса — Google'ни таклиф қилади", async () => {
    await upsertGoogleUser(t.db, { sub: "g-1", email: "g@example.com", name: "G", picture: null });
    const r = await post("/auth/login", { email: "g@example.com", password: "whatever-1" });
    expect(r.statusCode).toBe(401);
    expect(r.json().error.code).toBe("email_google");
    expect((await register({ email: "g@example.com" })).json().error.code).toBe("email_google");
  });
});

describe("паролни тиклаш", () => {
  it("почтага ҳавола боради, янги пароль қўйилади, эскиси ишламайди", async () => {
    await register();
    await expect.poll(() => mailer.sent.length, { timeout: 3000 }).toBe(1);
    mailer.clear();
    const f = await post("/auth/password/forgot", { email: "ali@example.com" });
    expect(f.json()).toMatchObject({ ok: true });
    expect(mailer.sent).toHaveLength(1);
    expect(mailer.sent[0].subject).toContain("Almashaman");
    expect(mailer.sent[0].html).toContain('<a href="https://obmen.example.uz/reset-password?token=');
    const token = linkToken(mailer.sent[0].text);

    expect((await post("/auth/password/reset", { token, password: "short" })).statusCode).toBe(400);
    const r = await post("/auth/password/reset", { token, password: "new-secret-456" });
    expect(r.statusCode).toBe(200);
    expect(r.json().token).toBeTruthy();
    // Ҳавола бир марталик.
    expect((await post("/auth/password/reset", { token, password: "another-789" })).json().error.code).toBe("link_invalid");

    expect((await post("/auth/login", { email: "ali@example.com", password: "secret-123" })).statusCode).toBe(401);
    expect((await post("/auth/login", { email: "ali@example.com", password: "new-secret-456" })).statusCode).toBe(200);
  });

  it("йўқ почта учун ҳам бир хил жавоб; соатига кўпи билан 3 та хат", async () => {
    const none = await post("/auth/password/forgot", { email: "nobody@example.com" });
    expect(none.statusCode).toBe(200);
    expect(mailer.sent).toHaveLength(0);

    await register();
    await expect.poll(() => mailer.sent.length, { timeout: 3000 }).toBe(1);
    mailer.clear();
    for (let i = 0; i < 5; i++) await post("/auth/password/forgot", { email: "ali@example.com" });
    expect(mailer.sent).toHaveLength(3);
    // Фақат охирги ҳавола ишлайди.
    const [first, , last] = mailer.sent.map((m) => linkToken(m.text));
    expect((await post("/auth/password/reset", { token: first, password: "new-secret-456" })).statusCode).toBe(400);
    expect((await post("/auth/password/reset", { token: last, password: "new-secret-456" })).statusCode).toBe(200);
  });

  it("Telegram уланган бўлса, ҳавола ботга ҳам боради (хабарномалар ўчиқ бўлса ҳам)", async () => {
    const id = (await register()).json().user.id;
    await t.db.user.update({ where: { id }, data: { telegramId: 777n, notifyTelegram: false } });
    t.notifier.clear();
    await post("/auth/password/forgot", { email: "ali@example.com" });
    await expect.poll(() => t.notifier.events.some((e) => e.type === "password_reset"), { timeout: 3000 }).toBe(true);
    const ev = t.notifier.events.find((e) => e.type === "password_reset");
    expect(ev!.type === "password_reset" && ev!.link).toMatch(/^https:\/\/obmen\.example\.uz\/reset-password\?token=/);
  });
});

describe("Google ва почта ҳисоблари", () => {
  it("тасдиқланган почтали ҳисобга Google уланади, пароль сақланади", async () => {
    const id = (await register()).json().user.id;
    await t.db.user.update({ where: { id }, data: { emailVerified: true } });
    const { user, created } = await upsertGoogleUser(t.db, { sub: "g-9", email: "ALI@example.com", name: "Ali", picture: null });
    expect(created).toBe(false);
    expect(user.id).toBe(id);
    expect(user.googleId).toBe("g-9");
    expect(user.passwordHash).not.toBeNull();
  });

  it("тасдиқланмаган почтали ҳисобга Google уланса, бегона қўйган пароль ўчирилади", async () => {
    const id = (await register()).json().user.id;
    const { user } = await upsertGoogleUser(t.db, { sub: "g-9", email: "ali@example.com", name: "Ali", picture: null });
    expect(user.id).toBe(id);
    expect(user.emailVerified).toBe(true);
    expect(user.passwordHash).toBeNull();
    expect((await post("/auth/login", { email: "ali@example.com", password: "secret-123" })).statusCode).toBe(401);
  });
});
