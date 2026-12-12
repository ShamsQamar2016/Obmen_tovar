-- Эълоннинг тумани/шаҳри (ихтиёрий)
ALTER TABLE "Item" ADD COLUMN "district" TEXT;

CREATE INDEX "Item_city_district_idx" ON "Item"("city", "district");
