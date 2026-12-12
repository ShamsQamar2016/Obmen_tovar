import { describe, expect, it } from "vitest";
import { loadConfig } from "../src/config";
import { SiteMonitor } from "../src/services/monitor";

const okDb = { $queryRaw: async () => [{ "?column?": 1 }] } as never;
const badDb = { $queryRaw: async () => Promise.reject(new Error("connection refused")) } as never;

function fakeFetch(webStatus: number | Error) {
  const calls: { url: string; body?: string }[] = [];
  const fn = (async (url: string, init?: RequestInit) => {
    calls.push({ url, body: init?.body as string | undefined });
    if (url.includes("hc-ping")) return new Response("OK");
    if (webStatus instanceof Error) throw webStatus;
    return new Response("", { status: webStatus });
  }) as unknown as typeof fetch;
  return { fn, calls };
}

describe("сайт кузатуви (Healthchecks)", () => {
  it("ҳаммаси жойида — оддий ping", async () => {
    const f = fakeFetch(200);
    const m = new SiteMonitor({ db: okDb, pingUrl: "https://hc-ping.com/abc", webUrl: "https://almashaman.uz", fetchFn: f.fn });
    expect(await m.run()).toEqual([]);
    expect(f.calls.map((c) => c.url)).toEqual(["https://almashaman.uz", "https://hc-ping.com/abc"]);
  });

  it("база ёки сайт ишламаса — /fail ва сабаби", async () => {
    const f = fakeFetch(502);
    const m = new SiteMonitor({ db: badDb, pingUrl: "https://hc-ping.com/abc", webUrl: "https://almashaman.uz", fetchFn: f.fn });
    const p = await m.run();
    expect(p).toEqual(["database: connection refused", "website: HTTP 502"]);
    const ping = f.calls.at(-1)!;
    expect(ping.url).toBe("https://hc-ping.com/abc/fail");
    expect(ping.body).toContain("HTTP 502");
  });

  it("MONITOR_PING_URL фақат https бўлса олинади", () => {
    const base = { JWT_SECRET: "x".repeat(32) };
    expect(loadConfig({ ...base, MONITOR_PING_URL: "https://hc-ping.com/abc/" }).monitorPingUrl).toBe("https://hc-ping.com/abc");
    expect(loadConfig({ ...base, MONITOR_PING_URL: "http://x" }).monitorPingUrl).toBeNull();
    expect(loadConfig(base).monitorPingUrl).toBeNull();
  });
});
