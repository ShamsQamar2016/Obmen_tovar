import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { MemoryMailer } from "../src/lib/mail";
import { setupTestApp } from "./helpers";

let t: Awaited<ReturnType<typeof setupTestApp>>;
const mailer = new MemoryMailer();
const ADMIN_TG = 999002n;

beforeAll(async () => {
  t = await setupTestApp({ mailer, env: { ADMIN_TELEGRAM_IDS: `${ADMIN_TG}` } });
});
afterAll(async () => {
  await t.app.close();
  await t.db.$disconnect();
});
beforeEach(async () => {
  await t.db.$executeRawUnsafe('TRUNCATE "Feedback" CASCADE');
  await t.reset();
  mailer.clear();
});

const send = (payload: object, headers: Record<string, string> = {}, ip = "10.0.0.1") =>
  t.app.inject({ method: "POST", url: "/feedback", payload, headers, remoteAddress: ip });
const wait = () => new Promise((r) => setTimeout(r, 30));

async function admin() {
  const a = await t.login("Админ");
  await t.db.user.update({ where: { id: a.id }, data: { telegramId: ADMIN_TG } });
  return a;
}

describe("админга мурожаат", () => {
  it("кирмаган одам алоқасиз ёза олмайди; алоқа билан — админга боради", async () => {
    const a = await admin();
    const no = await send({ kind: "QUESTION", text: "Қандай ишлайди?" });
    expect(no.statusCode).toBe(400);
    expect(no.json().error.code).toBe("contact_required");

    const ok = await send({ kind: "IDEA", text: "Тунги режим қўшинглар", contact: "ali@example.com" });
    expect(ok.statusCode).toBe(201);
    await wait();
    const ev = t.notifier.events.find((e) => e.type === "feedback_new");
    expect(ev && ev.type === "feedback_new" && ev.admins.map((x) => x.id)).toEqual([a.id]);
    expect(ev && ev.type === "feedback_new" && ev.feedback.contact).toBe("ali@example.com");
  });

  it("соатига 5 тадан кўп юбориб бўлмайди", async () => {
    for (let i = 0; i < 5; i++) expect((await send({ kind: "QUESTION", text: `Савол рақам ${i}`, contact: "+998901234567" }, {}, "10.0.0.9")).statusCode).toBe(201);
    expect((await send({ kind: "QUESTION", text: "Яна битта савол", contact: "+998901234567" }, {}, "10.0.0.9")).statusCode).toBe(429);
  });

  it("админ рўйхатни кўради; жавоб Telegram'га ёки почтага боради", async () => {
    const a = await admin();
    const u = await t.login("Телеграмчи");
    await t.db.user.update({ where: { id: u.id }, data: { telegramId: 555123n } });
    expect((await send({ kind: "PROBLEM", text: "Расм юкланмаяпти" }, u.auth)).statusCode).toBe(201);
    expect((await send({ kind: "QUESTION", text: "Пулли эмасми?", contact: "guest@example.com" }, {}, "10.0.0.2")).statusCode).toBe(201);

    expect((await t.app.inject({ method: "GET", url: "/admin/feedback", headers: u.auth })).statusCode).toBe(403);
    const list = (await t.app.inject({ method: "GET", url: "/admin/feedback", headers: a.auth })).json();
    expect(list.map((f: { text: string }) => f.text)).toEqual(["Расм юкланмаяпти", "Пулли эмасми?"]);
    expect(list[0].user.name).toBe("Телеграмчи");
    expect((await t.app.inject({ method: "GET", url: "/admin/stats", headers: a.auth })).json().openFeedback).toBe(2);

    t.notifier.clear();
    const r1 = await t.app.inject({ method: "POST", url: `/admin/feedback/${list[0].id}/reply`, headers: a.auth, payload: { text: "Тузатдик!" } });
    expect(r1.json().delivered).toBe("telegram");
    await wait();
    const ev = t.notifier.events.find((e) => e.type === "feedback_reply");
    expect(ev && ev.type === "feedback_reply" && ev.feedback.reply).toBe("Тузатдик!");

    const r2 = await t.app.inject({ method: "POST", url: `/admin/feedback/${list[1].id}/reply`, headers: a.auth, payload: { text: "Йўқ, бепул." } });
    expect(r2.json().delivered).toBe("email");
    expect(mailer.sent).toHaveLength(1);
    expect(mailer.sent[0].to).toBe("guest@example.com");
    expect(mailer.sent[0].text).toContain("Йўқ, бепул.");

    expect((await t.app.inject({ method: "GET", url: "/admin/feedback", headers: a.auth })).json()).toEqual([]);
    const done = (await t.app.inject({ method: "GET", url: "/admin/feedback?status=RESOLVED", headers: a.auth })).json();
    expect(done).toHaveLength(2);
  });

  it("телефон алоқали меҳмонга жавоб етказилмайди (none)", async () => {
    const a = await admin();
    await send({ kind: "QUESTION", text: "Телефон рақамим бор", contact: "+998901112233" }, {}, "10.0.0.3");
    const [f] = (await t.app.inject({ method: "GET", url: "/admin/feedback", headers: a.auth })).json();
    const r = await t.app.inject({ method: "POST", url: `/admin/feedback/${f.id}/reply`, headers: a.auth, payload: { text: "Қўнғироқ қиламиз" } });
    expect(r.json().delivered).toBe("none");
  });
});
