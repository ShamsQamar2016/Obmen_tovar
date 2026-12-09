-- Аралаш тилни ва хатоли матнни код ҳам аниқлайдиган бўлди, рақамдан кейинги сўзлар ўгириладиган бўлди:
-- ҳамма эълонлар фонда яна бир марта қайта таржима қилинади.
UPDATE "Item" SET "translations" = NULL, "srcLang" = NULL, "trFails" = 0 WHERE "translations" IS NOT NULL OR "trFails" > 0;
