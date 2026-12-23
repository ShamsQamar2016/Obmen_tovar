-- Эълон тури (алмашув, сотув, ижара, текин), нарх ва ҳолат; сотувчининг телефонини кўрсатиш.
ALTER TABLE "Item" ADD COLUMN "kind" TEXT NOT NULL DEFAULT 'swap';
ALTER TABLE "Item" ADD COLUMN "price" BIGINT;
ALTER TABLE "Item" ADD COLUMN "currency" TEXT;
ALTER TABLE "Item" ADD COLUMN "negotiable" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Item" ADD COLUMN "rentPeriod" TEXT;
ALTER TABLE "Item" ADD COLUMN "condition" TEXT;

-- Мавжуд текин эълонлар.
UPDATE "Item" SET "kind" = 'free' WHERE "free" = true;

CREATE INDEX "Item_kind_status_createdAt_idx" ON "Item"("kind", "status", "createdAt");
CREATE INDEX "Item_kind_status_currency_price_idx" ON "Item"("kind", "status", "currency", "price");

ALTER TABLE "User" ADD COLUMN "showPhone" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "SavedSearch" ADD COLUMN "kind" TEXT;
