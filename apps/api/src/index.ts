import { webhookCallback } from "grammy";
import { buildApp } from "./app";
import { loadConfig } from "./config";
import { noMailer, resendMailer } from "./lib/mail";
import { prisma } from "./lib/db";
import { createBot, setBotCommands } from "./telegram/bot";
import { MemoryNotifier, fireAndForget, type Notifier } from "./telegram/notifier";
import { TelegramNotifier } from "./telegram/telegram-notifier";
import { processTradeTimeouts } from "./services/trade-timeouts";
import { ChannelPublisher } from "./services/channel";
import { SearchAlerts } from "./services/alerts";
import { SiteMonitor } from "./services/monitor";
import { createRelay } from "./relay";

/** Бот қабул қиладиган хабар турлари (канал постлари ҳам — «Янгиликлар» учун). */
const ALLOWED_UPDATES = ["message", "callback_query", "channel_post", "edited_channel_post", "my_chat_member"] as const;

async function main() {
  const cfg = loadConfig();

  // Кўприк режими (Render'дан кўчгандан кейин): ҳамма сўров янги серверга узатилади, бот ва навбатлар ўчиқ.
  if (cfg.relayTo) {
    const relay = createRelay(cfg.relayTo, cfg.jwtSecret);
    relay.listen(cfg.port, "0.0.0.0", () => console.log(`Кўприк режими: ҳамма сўров ${cfg.relayTo} га узатилади`));
    const stop = () => relay.close(() => process.exit(0));
    process.on("SIGINT", stop);
    process.on("SIGTERM", stop);
    return;
  }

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

  const { app, ctx } = await buildApp({ db: prisma, cfg, notifier, logger: true, mailer });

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
        allowed_updates: [...ALLOWED_UPDATES],
      });
      app.log.info("Telegram бот webhook режимида ишлаяпти");
    } else {
      void bot.start({ allowed_updates: [...ALLOWED_UPDATES], onStart: (me) => app.log.info(`Telegram бот @${me.username} long polling режимида ишлаяпти`) });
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

  // Таржима қилинмаган эълонлар (эскилари ва аввал хато берганлари): ҳар 5 дақиқада 20 тадан.
  const sweep = () => ctx.translator.sweep(20).catch((e) => app.log.warn(e, "translation sweep failed"));
  const trTimer = ctx.translator.enabled ? setInterval(sweep, 5 * 60_000) : null;
  if (trTimer) setTimeout(sweep, 2 * 60_000);

  // Янги эълонларни Telegram каналга чиқариш ва ёпилганларини олиб ташлаш: ҳар 2 дақиқада.
  const publisher = bot
    ? new ChannelPublisher({ db: prisma, cfg, api: bot.api, onError: (e) => app.log.warn(e, "channel publish failed") })
    : null;
  const chTimer = publisher?.enabled
    ? setInterval(() => void publisher.sweep().catch((e) => app.log.warn(e, "channel sweep failed")), 2 * 60_000)
    : null;

  // «Хабар бер»: янги эълонлар сақланган қидирувларга мос келса — Telegram'да хабар. Ҳар 2 дақиқада.
  const alerts = new SearchAlerts({ db: prisma });
  const alTimer = setInterval(
    () =>
      void alerts
        .sweep()
        .then((ev) => fireAndForget(notifier, ev, (e) => app.log.warn(e, "search alert failed")))
        .catch((e) => app.log.warn(e, "search alerts sweep failed")),
    2 * 60_000,
  );

  // Кузатув: MONITOR_PING_URL берилган бўлса, ҳар 5 дақиқада база ва сайт текширилиб, Healthchecks'га юборилади.
  const monitor = cfg.monitorPingUrl ? new SiteMonitor({ db: prisma, pingUrl: cfg.monitorPingUrl, webUrl: cfg.publicWebUrl }) : null;
  const monTimer = monitor
    ? setInterval(() => void monitor.run().then((p) => p.length && app.log.warn({ problems: p }, "monitor: problems")), 5 * 60_000)
    : null;
  if (monitor) setTimeout(() => void monitor.run(), 30_000);

  const stop = async () => {
    clearInterval(timer);
    if (monTimer) clearInterval(monTimer);
    clearInterval(alTimer);
    if (trTimer) clearInterval(trTimer);
    if (chTimer) clearInterval(chTimer);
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
