function bool(v: string | undefined, def = false): boolean {
  if (v === undefined || v === "") return def;
  return ["1", "true", "yes", "on"].includes(v.toLowerCase());
}

export interface CloudinaryCfg {
  cloudName: string;
  apiKey: string;
  apiSecret: string;
}

/** CLOUDINARY_URL = "cloudinary://API_KEY:API_SECRET@CLOUD_NAME" (Cloudinary кабинетидаги «API environment variable»). */
export function parseCloudinaryUrl(v: string | undefined): CloudinaryCfg | null {
  const s = (v ?? "").trim().replace(/^CLOUDINARY_URL=/, "");
  if (!s) return null;
  // Cloudinary кабинетида қатор «<your_api_key>:<your_api_secret>» билан кўрсатилади — уларни ҳақиқий калитлар билан алмаштириш керак.
  if (/[<>]/.test(s)) {
    throw new Error("CLOUDINARY_URL ичидаги <your_api_key> ва <your_api_secret> ўрнига ҳақиқий API Key ва API Secret қўйилмаган");
  }
  const m = /^cloudinary:\/\/([^:@\s]+):([^@\s]+)@([A-Za-z0-9_-]+)\/?$/.exec(s);
  if (!m) throw new Error("CLOUDINARY_URL нотўғри: cloudinary://API_KEY:API_SECRET@CLOUD_NAME кўринишида бўлиши керак");
  return { apiKey: m[1], apiSecret: decodeURIComponent(m[2]), cloudName: m[3] };
}

export interface Config {
  port: number;
  publicApiUrl: string;
  publicWebUrl: string;
  /** APK релизлари турадиган GitHub репозиторийси (owner/name). */
  githubRepo: string;
  /** Healthchecks.io ping манзили: сайт ва база ҳар 5 дақиқада текширилади (бўш бўлса — ўчиқ). */
  monitorPingUrl: string | null;
  jwtSecret: string;
  /** Кўчиш учун: берилса, бу сервер фақат кўприк — ҳамма сўровни шу манзилга узатади (src/relay.ts). */
  relayTo: string | null;
  uploadDir: string;
  /** Берилган бўлса, расмлар Cloudinary'да сақланади. */
  cloudinary: CloudinaryCfg | null;
  /** Cloudinary бўлмаганда расмлар қаерда: "db" (база, асосий) ёки "disk" (UPLOAD_DIR). */
  photoStorage: "db" | "disk";
  /** Google орқали кириш: Google Cloud'даги OAuth Client ID (махфий эмас). Бўш бўлса — ўчиқ. */
  googleClientId: string;
  /** Почта (Resend). Иккаласи берилмаса — почта юборилмайди. */
  mail: { resendApiKey: string; from: string } | null;
  /**
   * Сунъий интеллект (Claude): расмдан эълонни тўлдириш ва янги эълонларни текшириш.
   * ANTHROPIC_API_KEY берилмаса — ўчиқ.
   */
  /** translateModel — эълонларни таржима қилиш учун (арзонроқ модель етарли). */
  ai: { apiKey: string; model: string; translateModel: string } | null;
  devLogin: boolean;
  /** Админлар: Telegram ID'лари (ботда /id буйруғи кўрсатади) ва тасдиқланган почталар. */
  admins: { telegramIds: bigint[]; emails: string[] };
  corsOrigins: string[];
  telegram: {
    token: string;
    username: string;
    webhookSecret: string;
    /**
     * Telegram канал (TELEGRAM_CHANNEL=@almashaman): бот каналда админ бўлса, постлари иловада ва сайтда
     * «Янгиликлар» бўлимида кўринади, янги эълонлар эса каналга чиқади. Бўш — ўчиқ.
     * username — @сиз номи (ҳавола учун), id — рақами (-100...) берилган бўлса.
     */
    channel: { username: string | null; id: string | null; autopost: boolean } | null;
  };
}

/** "@almashaman", "https://t.me/almashaman", "almashaman" ёки "-1001234567890". */
export function parseChannel(raw: string | undefined, autopost: string | undefined): Config["telegram"]["channel"] {
  const v = (raw ?? "").trim().replace(/^https?:\/\/t\.me\//i, "").replace(/^@/, "").replace(/\/$/, "");
  if (!v) return null;
  const on = bool(autopost?.trim(), true);
  if (/^-100\d{5,15}$/.test(v)) return { username: null, id: v, autopost: on };
  if (/^[A-Za-z][A-Za-z0-9_]{3,31}$/.test(v)) return { username: v, id: null, autopost: on };
  return null;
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
    githubRepo: /^[\w.-]+\/[\w.-]+$/.test(env.GITHUB_REPO ?? "") ? env.GITHUB_REPO! : "ShamsQamar2016/Obmen_tovar",
    monitorPingUrl: /^https:\/\/\S+$/.test(env.MONITOR_PING_URL?.trim() ?? "") ? env.MONITOR_PING_URL!.trim().replace(/\/$/, "") : null,
    jwtSecret,
    relayTo: env.RELAY_TO?.trim() ? normalizeUrl(env.RELAY_TO) : null,
    uploadDir: env.UPLOAD_DIR ?? "./uploads",
    cloudinary: parseCloudinaryUrl(env.CLOUDINARY_URL),
    photoStorage: env.PHOTO_STORAGE === "disk" ? "disk" : "db",
    googleClientId: (env.GOOGLE_CLIENT_ID ?? "").trim(),
    mail:
      env.RESEND_API_KEY?.trim() && env.MAIL_FROM?.trim()
        ? { resendApiKey: env.RESEND_API_KEY.trim(), from: env.MAIL_FROM.trim() }
        : null,
    ai: env.ANTHROPIC_API_KEY?.trim()
      ? {
          apiKey: env.ANTHROPIC_API_KEY.trim(),
          model: env.AI_MODEL?.trim() || "claude-haiku-5-5",
          translateModel: env.AI_TRANSLATE_MODEL?.trim() || env.AI_MODEL?.trim() || "claude-haiku-5-5",
        }
      : null,
    devLogin: bool(env.DEV_LOGIN),
    admins: {
      telegramIds: (env.ADMIN_TELEGRAM_IDS ?? "")
        .split(/[\s,]+/)
        .filter((s) => /^\d{1,20}$/.test(s))
        .map((s) => BigInt(s)),
      emails: (env.ADMIN_EMAILS ?? "")
        .split(/[\s,]+/)
        .map((s) => s.trim().toLowerCase())
        .filter((s) => s.includes("@")),
    },
    corsOrigins: (env.CORS_ORIGINS ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean),
    telegram: {
      token: env.TELEGRAM_BOT_TOKEN ?? "",
      username: (env.TELEGRAM_BOT_USERNAME ?? "").replace(/^@/, ""),
      // Telegram фақат A-Z, a-z, 0-9, "_" ва "-" белгиларини қабул қилади.
      webhookSecret: (env.TELEGRAM_WEBHOOK_SECRET ?? "").replace(/[^A-Za-z0-9_-]/g, "").slice(0, 256),
      channel: parseChannel(env.TELEGRAM_CHANNEL, env.TELEGRAM_CHANNEL_AUTOPOST),
    },
  };
}
