function bool(v: string | undefined, def = false): boolean {
  if (v === undefined || v === "") return def;
  return ["1", "true", "yes", "on"].includes(v.toLowerCase());
}

export interface Config {
  port: number;
  publicApiUrl: string;
  publicWebUrl: string;
  jwtSecret: string;
  uploadDir: string;
  devLogin: boolean;
  corsOrigins: string[];
  telegram: {
    token: string;
    username: string;
    webhookSecret: string;
  };
}

/** "example.com" → "https://example.com"; охиридаги "/" олиб ташланади. */
export function normalizeUrl(v: string): string {
  const s = v.trim().replace(/\/$/, "");
  return /^https?:\/\//.test(s) ? s : `https://${s}`;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const jwtSecret = env.JWT_SECRET ?? "";
  if (jwtSecret.length < 16) {
    throw new Error("JWT_SECRET камида 16 белгидан иборат бўлиши керак (.env файлини текширинг)");
  }
  return {
    port: Number(env.PORT ?? 4000),
    // Render ўзи RENDER_EXTERNAL_URL беради (https://...onrender.com).
    publicApiUrl: normalizeUrl(env.PUBLIC_API_URL || env.RENDER_EXTERNAL_URL || "http://localhost:4000"),
    publicWebUrl: normalizeUrl(env.PUBLIC_WEB_URL || "http://localhost:3000"),
    jwtSecret,
    uploadDir: env.UPLOAD_DIR ?? "./uploads",
    devLogin: bool(env.DEV_LOGIN),
    corsOrigins: (env.CORS_ORIGINS ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean),
    telegram: {
      token: env.TELEGRAM_BOT_TOKEN ?? "",
      username: (env.TELEGRAM_BOT_USERNAME ?? "").replace(/^@/, ""),
      // Telegram фақат A-Z, a-z, 0-9, "_" ва "-" белгиларини қабул қилади.
      webhookSecret: (env.TELEGRAM_WEBHOOK_SECRET ?? "").replace(/[^A-Za-z0-9_-]/g, "").slice(0, 256),
    },
  };
}
