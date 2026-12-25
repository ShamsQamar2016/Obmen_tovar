import { createServer, type IncomingMessage, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createRelay, relayedIp, relayKey } from "../src/relay";
import { loadConfig } from "../src/config";

const SECRET = "test-secret-test-secret-test-secret";
const listen = (s: Server) => new Promise<string>((r) => s.listen(0, "127.0.0.1", () => r(`http://127.0.0.1:${(s.address() as AddressInfo).port}`)));

describe("кўчиш кўприги", () => {
  let last: { req: IncomingMessage; body: Buffer } | null = null;
  const upstream = createServer((req, res) => {
    const parts: Buffer[] = [];
    req.on("data", (d) => parts.push(d));
    req.on("end", () => {
      last = { req, body: Buffer.concat(parts) };
      if (req.url === "/bad") return void res.writeHead(422, { "content-type": "application/json" }).end('{"error":{"code":"x"}}');
      res.writeHead(200, { "content-type": "image/jpeg", "cache-control": "max-age=5" }).end(Buffer.from([1, 2, 3]));
    });
  });
  let relay: Server;
  let url = "";
  beforeAll(async () => {
    relay = createRelay(await listen(upstream), SECRET);
    url = await listen(relay);
  });
  afterAll(() => {
    relay.closeAllConnections();
    relay.close();
    upstream.closeAllConnections();
    upstream.close();
  });

  it("сўров ва жавобни ўзгартирмай узатади", async () => {
    const body = Buffer.alloc(300_000, 7);
    const r = await fetch(`${url}/photos/a.jpg?w=320`, {
      method: "POST",
      body,
      headers: { authorization: "Bearer t", "accept-language": "ru", "content-type": "application/octet-stream" },
    });
    expect(r.status).toBe(200);
    expect(r.headers.get("cache-control")).toBe("max-age=5");
    expect([...new Uint8Array(await r.arrayBuffer())]).toEqual([1, 2, 3]);
    expect(last!.req.url).toBe("/photos/a.jpg?w=320");
    expect(last!.req.method).toBe("POST");
    expect(last!.req.headers.authorization).toBe("Bearer t");
    expect(last!.req.headers["accept-language"]).toBe("ru");
    expect(last!.body.equals(body)).toBe(true);
  });

  it("хато жавоб коди ҳам ўзидай ўтади", async () => {
    expect((await fetch(`${url}/bad`)).status).toBe(422);
  });

  it("фойдаланувчининг IP манзилини узатади, ташқаридан қўйилган калитни олиб ташлайди", async () => {
    await fetch(`${url}/x`, { headers: { "x-forwarded-for": "203.0.113.9, 10.0.0.1", "x-relay-key": "soxta", "x-relay-ip": "1.1.1.1" } });
    expect(relayedIp(last!.req.headers, relayKey(SECRET))).toBe("203.0.113.9");
    expect(relayedIp({ "x-relay-key": "soxta", "x-relay-ip": "1.1.1.1" }, relayKey(SECRET))).toBeNull();
  });

  it("соғлиқ текширувига ўзи жавоб беради; янги сервер ўчиқ бўлса 503", async () => {
    const dead = createRelay("http://127.0.0.1:9", SECRET);
    const u = await listen(dead);
    expect((await fetch(`${u}/health`)).status).toBe(200);
    const r = await fetch(`${u}/items`);
    expect(r.status).toBe(503);
    expect((await r.json()).error.code).toBe("relay_down");
    dead.closeAllConnections();
    dead.close();
  });

  it("RELAY_TO берилмаса кўприк ўчиқ", () => {
    expect(loadConfig({ JWT_SECRET: SECRET }).relayTo).toBeNull();
    expect(loadConfig({ JWT_SECRET: SECRET, RELAY_TO: "api.almashaman.uz/" }).relayTo).toBe("https://api.almashaman.uz");
  });
});
