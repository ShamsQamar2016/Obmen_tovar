import { INDEXNOW_KEY, appPath, incomingAppPath, safeSitePath } from "@obmen/shared";
import { describe, expect, it } from "vitest";
import { indexNow, indexNowEnabled } from "../src/lib/indexnow";

describe("Сайт ҳаволаси иловада қайси экранни очади", () => {
  it("эълон, таклиф ва профиль ўз экранига, қолганлари бош экранга", () => {
    expect(incomingAppPath("https://almashaman.uz/items/abc123")).toBe("/items/abc123");
    expect(incomingAppPath("https://www.almashaman.uz/offers/o1?x=1")).toBe("/offers/o1");
    expect(incomingAppPath("https://almashaman.uz/items/abc/edit")).toBe("/items/abc");
    expect(incomingAppPath("https://almashaman.uz/items/new")).toBe("/new");
    expect(incomingAppPath("https://almashaman.uz/my/")).toBe("/my");
    expect(incomingAppPath("https://almashaman.uz/terms")).toBe("/");
  });
  it("Telegram'даги «Иловада очиш» (/open?to=…) — ичидаги саҳифага", () => {
    expect(incomingAppPath("https://almashaman.uz/open?to=%2Foffers%2Fo7")).toBe("/offers/o7");
    expect(incomingAppPath("https://almashaman.uz/open?to=https://evil.example")).toBe("/");
  });
  it("бошқа сайт ва илова схемаси ўзгаришсиз қолади", () => {
    expect(incomingAppPath("obmentovar://items/x")).toBe("obmentovar://items/x");
    expect(incomingAppPath("https://evil.example/items/x")).toBe("https://evil.example/items/x");
    expect(appPath("/users/u1/chain")).toBe("/users/u1");
  });
});

describe("Киргандан кейин қайтиш манзили (/login?next=…)", () => {
  it("ўз сайтимиз саҳифалари сўрови билан сақланади", () => {
    for (const p of ["/", "/items/new", "/items/new?kind=sale", "/c/books?kind=free&q=https://a.b", "/auth/app?t=abc123", "/my#x"]) expect(safeSitePath(p)).toBe(p);
  });
  it("бошқа сайтга олиб кетадиган ҳар хил ёзувлар бош саҳифага тушади", () => {
    const bad = ["https://evil.example", "//evil.example", "/\\evil.example", "/\\/evil.example", "\\\\evil.example", "/\t/evil.example", "/\n/evil.example", "/..//evil.example", "/.//evil.example", "javascript:alert(1)", " /x", "", null];
    for (const p of bad) expect(safeSitePath(p), JSON.stringify(p)).toBe("/");
  });
});

describe("IndexNow", () => {
  it("фақат ҳақиқий сайтда ёқилади", () => {
    expect(indexNowEnabled("https://almashaman.uz")).toBe(true);
    expect(indexNowEnabled("http://localhost:3000")).toBe(false);
    expect(indexNowEnabled("https://localhost")).toBe(false);
  });
  it("манзилларни йиғиб, бир сўровда юборади", async () => {
    const calls: { url: string; body: Record<string, unknown> }[] = [];
    const fetchFn = (async (url: string, init: RequestInit) => {
      calls.push({ url, body: JSON.parse(String(init.body)) });
      return new Response(null, { status: 202 });
    }) as unknown as typeof fetch;
    const errors: unknown[] = [];
    const n = indexNow("https://almashaman.uz", (e) => errors.push(e), { fetchFn, delayMs: 10_000 });
    n.item("a");
    n.item("b");
    n.item("a");
    await n.flush();
    await n.flush();
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe("https://api.indexnow.org/indexnow");
    expect(calls[0].body).toEqual({
      host: "almashaman.uz",
      key: INDEXNOW_KEY,
      keyLocation: `https://almashaman.uz/${INDEXNOW_KEY}.txt`,
      urlList: ["https://almashaman.uz/items/a", "https://almashaman.uz/items/b"],
    });
    expect(errors).toEqual([]);
  });
  it("хато жавоб сайтни бузмайди, фақат логга ёзилади", async () => {
    const fetchFn = (async () => new Response("bad", { status: 403 })) as unknown as typeof fetch;
    const errors: unknown[] = [];
    const n = indexNow("https://almashaman.uz", (e) => errors.push(e), { fetchFn });
    n.item("x");
    await n.flush();
    expect(errors).toHaveLength(1);
  });
});
