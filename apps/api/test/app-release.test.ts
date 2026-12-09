import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { loadConfig } from "../src/config";
import { cachedLatest, compareVersions, githubLatest } from "../src/lib/app-release";
import type { NotifyEvent } from "../src/telegram/notifier";
import { TelegramNotifier } from "../src/telegram/telegram-notifier";
import { setupTestApp } from "./helpers";

let latest: string | null = "0.5.0";
const t = await setupTestApp({ latestRelease: async () => latest });

afterAll(async () => {
  await t.app.close();
  await t.db.$disconnect();
});

beforeEach(async () => {
  await t.reset();
  await t.db.appRelease.deleteMany();
  latest = "0.5.0";
});

const releaseEvents = () => t.notifier.events.filter((e): e is Extract<NotifyEvent, { type: "app_release" }> => e.type === "app_release");

describe("янги APK ҳақида Telegram хабари", () => {
  it("Telegram'и уланган, хабарномаси ёқиқ ва блокланмаганларга бир марта юборилади", async () => {
    const a = await t.login("Release A");
    const b = await t.login("Release B");
    const c = await t.login("Release C");
    const d = await t.login("Release D");
    await t.login("Release NoTg");
    await t.db.user.update({ where: { id: a.id }, data: { telegramId: 1001n } });
    await t.db.user.update({ where: { id: b.id }, data: { telegramId: 1002n } });
    await t.db.user.update({ where: { id: c.id }, data: { telegramId: 1003n, notifyTelegram: false } });
    await t.db.user.update({ where: { id: d.id }, data: { telegramId: 1004n, isBlocked: true } });

    const r = await t.app.inject({ method: "POST", url: "/app-release/notify" });
    expect(r.statusCode).toBe(200);
    expect(r.json()).toEqual({ status: "sending", version: "0.5.0", recipients: 2 });
    await t.ctx.appRelease.sending;
    expect(releaseEvents().map((e) => e.user.id).sort()).toEqual([a.id, b.id].sort());
    expect(releaseEvents().every((e) => e.version === "0.5.0")).toBe(true);
    expect((await t.db.appRelease.findUnique({ where: { version: "0.5.0" } }))?.recipients).toBe(2);

    // Иккинчи марта чақирилса, қайта юборилмайди.
    t.notifier.clear();
    const again = await t.app.inject({ method: "POST", url: "/app-release/notify" });
    expect(again.json()).toEqual({ status: "already", version: "0.5.0" });
    expect(releaseEvents()).toHaveLength(0);

    // Янги версия чиқса, яна юборилади; эски версия қайтса — йўқ.
    latest = "0.6.0";
    expect((await t.app.inject({ method: "POST", url: "/app-release/notify" })).json().status).toBe("sending");
    await t.ctx.appRelease.sending;
    expect(releaseEvents()).toHaveLength(2);
    latest = "0.5.9";
    expect((await t.app.inject({ method: "POST", url: "/app-release/notify" })).json().status).toBe("already");
  });

  it("релиз топилмаса ҳеч нарса юборилмайди", async () => {
    latest = null;
    const r = await t.app.inject({ method: "POST", url: "/app-release/notify" });
    expect(r.json()).toEqual({ status: "none" });
    expect(await t.db.appRelease.count()).toBe(0);
  });

  it("версияларни солиштириш ва GitHub тегини ўқиш", async () => {
    expect(compareVersions("0.10.0", "0.9.9")).toBeGreaterThan(0);
    expect(compareVersions("0.5.0", "0.5.0")).toBe(0);
    expect(compareVersions("0.4.1", "0.5.0")).toBeLessThan(0);
    const fake = (body: unknown, ok = true) => (async () => ({ ok, json: async () => body })) as unknown as typeof fetch;
    expect(await githubLatest("o/r", fake({ tag_name: "v0.5.0" }))()).toBe("0.5.0");
    expect(await githubLatest("o/r", fake({ tag_name: "v0.5.0", prerelease: true }))()).toBeNull();
    expect(await githubLatest("o/r", fake({ tag_name: "<b>x</b>" }))()).toBeNull();
    expect(await githubLatest("o/r", fake({}, false))()).toBeNull();
  });

  it("хабар фойдаланувчи тилида, юклаб олиш тугмаси билан, «Иловада очиш»сиз", () => {
    const cfg = loadConfig({ JWT_SECRET: "x".repeat(32), PUBLIC_WEB_URL: "https://obmen.uz", PUBLIC_API_URL: "https://api.obmen.uz" });
    const n = new TelegramNotifier({} as never, cfg);
    const user = { id: "u", name: "U", telegramId: 1n, lang: "ru", notifyTelegram: true } as never;
    const [out] = n.build({ type: "app_release", user, version: "0.5.0" });
    expect(out.text).toContain("<b>0.5.0</b>");
    expect(out.text).toContain("новая версия");
    const urls = n.withSiteButton(out)!.inline_keyboard.flat().map((b) => ("url" in b ? b.url : null));
    expect(urls).toEqual(["https://obmen.uz/download", "https://obmen.uz/"]);
  });
});

describe("илова учун охирги версия", () => {
  it("GET /app/latest версия ва APK ҳаволасини қайтаради", async () => {
    const r = await t.app.inject({ method: "GET", url: "/app/latest" });
    expect(r.statusCode).toBe(200);
    expect(r.json()).toEqual({
      version: "0.5.0",
      apkUrl: "https://github.com/ShamsQamar2016/Obmen_tovar/releases/latest/download/obmen-tovar.apk",
    });
  });

  it("cachedLatest GitHub'ни вақтинча қайта сўрамайди, хатода null қайтаради", async () => {
    let calls = 0;
    let clock = 0;
    let fail = false;
    const c = cachedLatest(
      async () => {
        calls++;
        if (fail) throw new Error("down");
        return `0.6.${calls}`;
      },
      1000,
      () => clock,
    );
    expect(await c()).toBe("0.6.1");
    clock = 500;
    expect(await c()).toBe("0.6.1");
    expect(calls).toBe(1);
    clock = 1600;
    fail = true;
    expect(await c()).toBeNull();
    clock = 2700;
    fail = false;
    expect(await c()).toBe("0.6.3");
  });
});
