-- «Нимага алмашаман» бўйича Telegram хабарлари учун кунлик ҳисоб.
ALTER TABLE "Item" ADD COLUMN "wantsAlertAt" TIMESTAMP(3);
ALTER TABLE "Item" ADD COLUMN "wantsAlertCount" INTEGER NOT NULL DEFAULT 0;
