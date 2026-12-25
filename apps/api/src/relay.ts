import { createHmac, timingSafeEqual } from "node:crypto";
import { createServer, request as httpRequest, Agent as HttpAgent, type IncomingHttpHeaders, type Server } from "node:http";
import { request as httpsRequest, Agent as HttpsAgent } from "node:https";

/*
 * Кўчиш учун «кўприк» режими. RELAY_TO берилса, бу сервер ўзи ишламайди: ҳамма сўровни янги серверга
 * узатади (база, бот ва навбатлар ишга тушмайди). Эски илова версиялари эски onrender.com манзилини
 * билади, шунинг учун улар янгиланмасдан ҳам ишлайверади.
 *
 * Фойдаланувчининг ҳақиқий IP манзили (уринишлар чеклови учун) x-relay-ip'да боради. Янги сервер унга фақат
 * x-relay-key тўғри бўлса ишонади: калит иккала серверда бир хил бўлган JWT_SECRET'дан ҳисобланади.
 */

const HOP = new Set(["connection", "keep-alive", "proxy-authenticate", "proxy-authorization", "te", "trailer", "transfer-encoding", "upgrade", "host"]);

export function relayKey(jwtSecret: string): string {
  return createHmac("sha256", jwtSecret).update("almashaman-relay-v1").digest("hex");
}

function forward(headers: IncomingHttpHeaders): Record<string, string | string[]> {
  const out: Record<string, string | string[]> = {};
  for (const [k, v] of Object.entries(headers)) {
    if (v !== undefined && !HOP.has(k) && !k.startsWith("x-relay-") && !k.startsWith("x-forwarded-")) out[k] = v;
  }
  return out;
}

export function createRelay(target: string, jwtSecret: string, timeoutMs = 60_000): Server {
  const base = new URL(target);
  const secure = base.protocol === "https:";
  const agent = secure ? new HttpsAgent({ keepAlive: true }) : new HttpAgent({ keepAlive: true });
  const send = secure ? httpsRequest : httpRequest;
  const key = relayKey(jwtSecret);

  return createServer((req, res) => {
    // Render'нинг соғлиқ текшируви: кўприк ўзи тирик бўлса етарли.
    if (req.url === "/health") {
      res.writeHead(200, { "content-type": "application/json", "x-relay": "1" }).end('{"ok":true,"relay":true}');
      return;
    }
    const fwd = req.headers["x-forwarded-for"];
    const ip = (Array.isArray(fwd) ? fwd[0] : fwd)?.split(",")[0].trim() || req.socket.remoteAddress || "";
    const up = send(
      {
        protocol: base.protocol,
        hostname: base.hostname,
        port: base.port || undefined,
        method: req.method,
        path: req.url,
        agent,
        headers: {
          ...forward(req.headers),
          // Танаси бор сўровда узунлик номаълум бўлса (chunked), Node ўзи chunked юборади.
          host: base.host,
          "x-relay-ip": ip,
          "x-relay-key": key,
        },
      },
      (r) => {
        const headers: Record<string, string | string[]> = {};
        for (const [k, v] of Object.entries(r.headers)) if (v !== undefined && !HOP.has(k)) headers[k] = v;
        res.writeHead(r.statusCode ?? 502, headers);
        r.pipe(res);
        r.on("error", () => res.destroy());
      },
    );
    up.setTimeout(timeoutMs, () => up.destroy(new Error("timeout")));
    up.on("error", (e) => {
      console.error("relay failed", req.method, (req.url ?? "").split("?")[0], e.message);
      if (res.headersSent) res.destroy();
      else
        res
          .writeHead(503, { "content-type": "application/json; charset=utf-8", "access-control-allow-origin": "*", "retry-after": "10" })
          .end(JSON.stringify({ error: { message: "Сервер янгиланяпти, бир дақиқадан кейин қайта уриниб кўринг.", code: "relay_down" } }));
    });
    res.on("close", () => {
      if (!res.writableFinished) up.destroy();
    });
    req.pipe(up);
  });
}

/** Кўприкдан келган сўров бўлса — фойдаланувчининг IP манзили; калит нотўғри бўлса — null. */
export function relayedIp(headers: IncomingHttpHeaders, expectedKey: string): string | null {
  const got = headers["x-relay-key"];
  const ip = headers["x-relay-ip"];
  if (typeof got !== "string" || typeof ip !== "string" || got.length !== expectedKey.length) return null;
  if (!timingSafeEqual(Buffer.from(got), Buffer.from(expectedKey))) return null;
  return /^[0-9a-fA-F:.]{3,45}$/.test(ip) ? ip : null;
}
