import { SignJWT, createLocalJWKSet, exportJWK, generateKeyPair } from "jose";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { linkTelegram } from "../src/services/auth";
import { googleVerifier } from "../src/services/google";
import { setupTestApp } from "./helpers";

const CLIENT_ID = "test-client.apps.googleusercontent.com";
let t: Awaited<ReturnType<typeof setupTestApp>>;
let sign: (claims: Record<string, unknown>, opts?: { aud?: string; iss?: string; exp?: string }) => Promise<string>;
let otherKeySign: (claims: Record<string, unknown>) => Promise<string>;

beforeAll(async () => {
  // Google ўрнига ўзимизнинг калит: токенлар ҳақиқий имзо билан, лекин Google'га сўров кетмайди.
  const { publicKey, privateKey } = await generateKeyPair("RS256");
  const jwk = { ...(await exportJWK(publicKey)), kid: "k1", alg: "RS256" };
  const keys = createLocalJWKSet({ keys: [jwk] });
  sign = (claims, o = {}) =>
    new SignJWT(claims)
      .setProtectedHeader({ alg: "RS256", kid: "k1" })
      .setIssuer(o.iss ?? "https://accounts.google.com")
      .setAudience(o.aud ?? CLIENT_ID)
      .setIssuedAt()
      .setExpirationTime(o.exp ?? "5m")
      .sign(privateKey);
  const other = await generateKeyPair("RS256");
  otherKeySign = (claims) =>
    new SignJWT(claims).setProtectedHeader({ alg: "RS256", kid: "k1" }).setIssuer("https://accounts.google.com").setAudience(CLIENT_ID).setExpirationTime("5m").sign(other.privateKey);
  t = await setupTestApp({ googleVerify: googleVerifier(CLIENT_ID, keys) });
});
afterAll(async () => {
  await t.app.close();
  await t.db.$disconnect();
});
beforeEach(() => t.reset());

const google = (credential: string) => t.app.inject({ method: "POST", url: "/auth/google", payload: { credential } });

describe("Google орқали кириш", () => {
  it("биринчи марта — ҳисоб очилади, кейин — ўша ҳисобга киради", async () => {
    const claims = { sub: "g-123", email: "ali@example.com", email_verified: true, name: "Ali Valiyev", picture: "https://lh3.googleusercontent.com/a/x" };
    const r1 = await google(await sign(claims));
    expect(r1.statusCode).toBe(200);
    const b1 = r1.json();
    expect(b1.created).toBe(true);
    expect(b1.user).toMatchObject({ name: "Ali Valiyev", lang: "uz", googleLinked: true, googleEmail: "ali@example.com", telegramLinked: false });
    expect(b1.user.avatarUrl).toBe("https://lh3.googleusercontent.com/a/x");

    const r2 = await google(await sign(claims));
    expect(r2.json()).toMatchObject({ created: false, user: { id: b1.user.id } });

    // Олинган JWT билан профилни очиш мумкин
    const me = await t.app.inject({ method: "GET", url: "/me", headers: { authorization: `Bearer ${b1.token}` } });
    expect(me.json()).toMatchObject({ id: b1.user.id, googleLinked: true });
  });

  it("сохта, бегона ёки эскирган токенни рад этади", async () => {
    const c = { sub: "g-1", email: "x@example.com", email_verified: true, name: "X" };
    expect((await google(await sign(c, { aud: "someone-else" }))).statusCode).toBe(401); // бошқа сайт учун берилган
    expect((await google(await sign(c, { iss: "https://evil.example" }))).statusCode).toBe(401);
    expect((await google(await sign(c, { exp: "-1m" }))).statusCode).toBe(401);
    expect((await google(await otherKeySign(c))).statusCode).toBe(401); // Google имзоламаган
    expect((await google("x".repeat(40))).statusCode).toBe(401);
    expect(await t.db.user.count()).toBe(0);
  });

  it("тасдиқланмаган почтани сақламайди", async () => {
    const r = await google(await sign({ sub: "g-2", email: "fake@example.com", email_verified: false, name: "Y" }));
    expect(r.json().user.googleEmail).toBeNull();
  });

  it("созланмаган бўлса тушунарли хато", async () => {
    const off = await setupTestApp({ googleVerify: null });
    const r = await off.app.inject({ method: "POST", url: "/auth/google", payload: { credential: "x".repeat(40) } });
    expect(r.statusCode).toBe(503);
    expect((await off.app.inject({ method: "GET", url: "/config" })).json().googleClientId).toBeNull();
    await off.app.close();
    await off.db.$disconnect();
  });
});

describe("Google ҳисобига Telegram'ни улаш", () => {
  async function googleUser() {
    const b = (await google(await sign({ sub: "g-link", email: "l@example.com", email_verified: true, name: "Lola" }))).json();
    return { id: b.user.id as string, auth: { authorization: `Bearer ${b.token}` } };
  }

  it("улаш ҳаволаси берилади; бот тасдиқлаганда Telegram шу ҳисобга уланади", async () => {
    const u = await googleUser();
    const start = await t.app.inject({ method: "POST", url: "/auth/telegram/link", headers: u.auth });
    expect(start.statusCode).toBe(200);
    const { token, botUrl } = start.json();
    expect(botUrl).toBe(`https://t.me/obmen_test_bot?start=link_${token}`);

    const r = await linkTelegram(t.db, token, { id: 777, first_name: "Lola", username: "lola_tg" });
    expect(r.result).toBe("ok");
    const me = (await t.app.inject({ method: "GET", url: "/me", headers: u.auth })).json();
    expect(me).toMatchObject({ id: u.id, telegramLinked: true, telegramUsername: "lola_tg", googleLinked: true });
    expect(await t.db.user.count()).toBe(1); // янги ҳисоб очилмади

    // Ҳавола бир марта ишлайди
    expect((await linkTelegram(t.db, token, { id: 777, first_name: "Lola" })).result).toBe("used");
  });

  it("бошқа ҳисобга уланган Telegram'ни тортиб олмайди", async () => {
    const tgUser = await t.db.user.create({ data: { name: "Eski", telegramId: 555n } });
    const u = await googleUser();
    const { token } = (await t.app.inject({ method: "POST", url: "/auth/telegram/link", headers: u.auth })).json();
    const r = await linkTelegram(t.db, token, { id: 555, first_name: "Eski" });
    expect(r.result).toBe("taken");
    const after = await t.db.user.findUniqueOrThrow({ where: { id: u.id } });
    expect(after.telegramId).toBeNull();
    expect((await t.db.user.findUniqueOrThrow({ where: { id: tgUser.id } })).telegramId).toBe(555n);
  });

  it("кирмаган одам улаш ҳаволасини ололмайди; оддий кириш токени улаш учун ишламайди", async () => {
    expect((await t.app.inject({ method: "POST", url: "/auth/telegram/link" })).statusCode).toBe(401);
    const { token } = (await t.app.inject({ method: "POST", url: "/auth/telegram/start" })).json();
    expect((await linkTelegram(t.db, token, { id: 1, first_name: "A" })).result).toBe("not_found");
  });
});
