-- Эълон матнининг AI таржималари
ALTER TABLE "Item" ADD COLUMN "translations" JSONB;
ALTER TABLE "Item" ADD COLUMN "srcLang" TEXT;
ALTER TABLE "Item" ADD COLUMN "trFails" INTEGER NOT NULL DEFAULT 0;
