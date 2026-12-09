-- Таржима усули янгиланди (аралаш тилдаги ва хатолари кўп эълонлар учун): ҳамма эълонлар фонда қайта таржима қилинади.
UPDATE "Item" SET "translations" = NULL, "srcLang" = NULL, "trFails" = 0 WHERE "translations" IS NOT NULL OR "trFails" > 0;
