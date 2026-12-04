import { describe, expect, it } from "vitest";
import { loadConfig, normalizeUrl } from "../src/config";

describe("созламалар", () => {
  it("Render манзилини олади ва https қўшади", () => {
    const cfg = loadConfig({
      JWT_SECRET: "x".repeat(32),
      RENDER_EXTERNAL_URL: "https://obmen-tovar-api.onrender.com/",
      PUBLIC_WEB_URL: "obmen-tovar-web.onrender.com",
    });
    expect(cfg.publicApiUrl).toBe("https://obmen-tovar-api.onrender.com");
    expect(cfg.publicWebUrl).toBe("https://obmen-tovar-web.onrender.com");
    expect(normalizeUrl("http://localhost:4000/")).toBe("http://localhost:4000");
  });

  it("webhook калитидан Telegram қабул қилмайдиган белгиларни олиб ташлайди", () => {
    const cfg = loadConfig({ JWT_SECRET: "x".repeat(32), TELEGRAM_WEBHOOK_SECRET: "ab+c/d=e_f-g" });
    expect(cfg.telegram.webhookSecret).toBe("abcde_f-g");
  });
});
