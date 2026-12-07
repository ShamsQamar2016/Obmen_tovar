import { webhookCallback } from "grammy";
import { buildApp } from "./app";
import { loadConfig } from "./config";
import { noMailer, resendMailer } from "./lib/mail";
import { prisma } from "./lib/db";
import { createBot, setBotCommands } from "./telegram/bot";
import { MemoryNotifier, fireAndForget, type Notifier } from "./telegram/notifier";
import { TelegramNotifier } from "./telegram/telegram-notifier";
import { processTradeTimeouts } from "./services/trade-timeouts";

async function main() {
  const cfg = loadConfig();
  const mailer = cfg.mail ? resendMailer(cfg.mail.resendApiKey, cfg.mail.from) : noMailer;
  const bot = cfg.telegram.token
    ? createBot({
        db: prisma,
        cfg,
        mailer,
        emit: (events) => fireAndForget(notifier, events, (e) => console.error("notification failed", e)),
        log: (msg, err) => console.error(msg, err),
      })
    : null;
  const notifier: Notifier = bot ? new TelegramNotifier(bot.api, cfg) : new MemoryNotifier();

  const { app } = await buildApp({ db: prisma, cfg, notifier, logger: true, mailer });

  if (bot && cfg.telegram.webhookSecret) {
    app.post("/telegram/webhook", webhookCallback(bot, "fastify", { secretToken: cfg.telegram.webhookSecret }));
  }

  await app.listen({ port: cfg.port, host: "0.0.0.0" });

  if (!bot) {
    app.log.warn("TELEGRAM_BOT_TOKEN берилмаган: бот ўчиқ, хабарномалар юборилмайди.");
  } else {
    await setBotCommands(bot).catch((e) => app.log.error(e, "setMyCommands failed"));
    if (cfg.telegram.webhookSecret) {
      await bot.api.setWebhook(`${cfg.publicApiUrl}/telegram/webhook`, {
        secret_token: cfg.telegram.webhookSecret,
      });
      app.log.info("Telegram бот webhook режимида ишлаяпти");
    } else {
      void bot.start({ onStart: (me) => app.log.info(`Telegram бот @${me.username} long polling режимида ишлаяпти`) });
    }
  }

  // Осилиб қолган келишувлар: эслатмалар ва бир томон тасдиқлаганлар учун ўзи якунлаш (ҳар 30 дақиқада).
  let busy = false;
  const tick = async () => {
    if (busy) return;
    busy = true;
    try {
      fireAndForget(notifier, await processTradeTimeouts(prisma), (e) => app.log.error(e, "notification failed"));
    } catch (e) {
      app.log.error(e, "trade timeouts failed");
    } finally {
      busy = false;
    }
  };
  setTimeout(tick, 60_000);
  const timer = setInterval(tick, 30 * 60_000);

  const stop = async () => {
    clearInterval(timer);
    await bot?.stop().catch(() => {});
    await app.close();
    await prisma.$disconnect();
    process.exit(0);
  };
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
