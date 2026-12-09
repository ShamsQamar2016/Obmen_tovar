-- Каналдаги постлар тугмасиз, ҳаволали кўринишга ўтади (тугмали постда Telegram изоҳ ёзишни кўрсатмайди).
ALTER TABLE "Item" ADD COLUMN "channelFmt" INTEGER NOT NULL DEFAULT 2;
UPDATE "Item" SET "channelFmt" = 1 WHERE "channelState" = 1;
