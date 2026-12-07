-- «Текинга бераман»: эвазисиз бериладиган буюмлар.
ALTER TABLE "Item" ADD COLUMN "free" BOOLEAN NOT NULL DEFAULT false;
CREATE INDEX "Item_free_status_createdAt_idx" ON "Item"("free", "status", "createdAt");
-- Текин буюмга сўровда эвазига буюм бўлмайди.
ALTER TABLE "Offer" ALTER COLUMN "offeredItemId" DROP NOT NULL;
ALTER TABLE "Trade" ALTER COLUMN "itemAId" DROP NOT NULL;
