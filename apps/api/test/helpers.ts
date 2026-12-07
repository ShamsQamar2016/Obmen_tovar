import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PrismaClient } from "@prisma/client";
import { buildApp } from "../src/app";
import { loadConfig } from "../src/config";
import { MemoryNotifier } from "../src/telegram/notifier";
import type { GoogleVerifier } from "../src/services/google";
import type { Mailer } from "../src/lib/mail";
import type { AiClient } from "../src/services/ai";
import { TEST_DB } from "./global-setup";

export async function setupTestApp(
  opts: {
    googleVerify?: GoogleVerifier | null;
    mailer?: Mailer;
    env?: Record<string, string>;
    ai?: AiClient | null;
    latestRelease?: () => Promise<string | null>;
  } = {},
) {
  const db = new PrismaClient({ datasourceUrl: TEST_DB });
  const cfg = loadConfig({
    JWT_SECRET: "test-secret-test-secret-test-secret",
    DEV_LOGIN: "true",
    PUBLIC_API_URL: "https://api.example.uz",
    PUBLIC_WEB_URL: "https://obmen.example.uz",
    TELEGRAM_BOT_USERNAME: "obmen_test_bot",
    UPLOAD_DIR: mkdtempSync(join(tmpdir(), "obmen-uploads-")),
    ...opts.env,
  });
  const notifier = new MemoryNotifier();
  const { app, ctx } = await buildApp({ db, cfg, notifier, googleVerify: opts.googleVerify ?? null, mailer: opts.mailer, ai: opts.ai ?? null, latestRelease: opts.latestRelease ?? (async () => null) });
  await app.ready();

  async function reset() {
    await db.$executeRawUnsafe(
      'TRUNCATE "Message", "Trade", "Offer", "Item", "LoginToken", "User" RESTART IDENTITY CASCADE',
    );
    notifier.clear();
  }

  async function login(name: string) {
    const r = await app.inject({ method: "POST", url: "/auth/dev", payload: { name } });
    const body = r.json();
    // Тестдаги фойдаланувчилар 16 ёшдан катта деб тасдиқлаган.
    await app.inject({ method: "PATCH", url: "/me", headers: { authorization: `Bearer ${body.token}` }, payload: { ageConfirmed: true } });
    return { token: body.token as string, id: body.user.id as string, auth: { authorization: `Bearer ${body.token}` } };
  }

  async function createItem(auth: Record<string, string>, title: string, extra: Record<string, unknown> = {}) {
    const r = await app.inject({
      method: "POST",
      url: "/items",
      headers: auth,
      payload: { title, description: `${title} тавсифи`, category: "other", city: "tashkent_city", ...extra },
    });
    if (r.statusCode !== 201) throw new Error(`createItem failed: ${r.body}`);
    return r.json();
  }

  return { app, ctx, db, cfg, notifier, reset, login, createItem };
}
