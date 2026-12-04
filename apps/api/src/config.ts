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

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const jwtSecret = env.JWT_SECRET ?? "";
  if (jwtSecret.length < 16) {
    throw new Error("JWT_SECRET камида 16 белгидан иборат бўлиши керак (.env файлини текширинг)");
  }
  return {
    port: Number(env.PORT ?? 4000),
    publicApiUrl: (env.PUBLIC_API_URL ?? "http://localhost:4000").replace(/\/$/, ""),
    publicWebUrl: (env.PUBLIC_WEB_URL ?? "http://localhost:3000").replace(/\/$/, ""),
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
      webhookSecret: env.TELEGRAM_WEBHOOK_SECRET ?? "",
    },
  };
}
