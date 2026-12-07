ALTER TABLE "Offer" ADD COLUMN "acceptedAt" TIMESTAMP(3);
ALTER TABLE "Offer" ADD COLUMN "firstConfirmedAt" TIMESTAMP(3);
ALTER TABLE "Offer" ADD COLUMN "reminders" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Offer" ADD COLUMN "remindedAt" TIMESTAMP(3);
-- Аввал қабул қилинган алмашувлар: вақтни охирги ўзгаришдан оламиз.
UPDATE "Offer" SET "acceptedAt" = "updatedAt" WHERE "status" = 'ACCEPTED';
UPDATE "Offer" SET "firstConfirmedAt" = "updatedAt" WHERE "status" = 'ACCEPTED' AND ("fromConfirmed" <> "toConfirmed");
