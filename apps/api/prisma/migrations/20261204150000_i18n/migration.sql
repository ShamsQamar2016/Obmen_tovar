-- Фойдаланувчи тили
ALTER TABLE "User" ADD COLUMN "lang" TEXT NOT NULL DEFAULT 'uz';

-- Ҳудудлар энди тилдан мустақил калит билан сақланади (номи таржимадан олинади).
CREATE TEMP TABLE region_map (old TEXT PRIMARY KEY, id TEXT NOT NULL);
INSERT INTO region_map (old, id) VALUES
  ('Тошкент шаҳри', 'tashkent_city'),
  ('Тошкент вилояти', 'tashkent'),
  ('Андижон', 'andijan'),
  ('Бухоро', 'bukhara'),
  ('Жиззах', 'jizzakh'),
  ('Қашқадарё', 'kashkadarya'),
  ('Навоий', 'navoi'),
  ('Наманган', 'namangan'),
  ('Самарқанд', 'samarkand'),
  ('Сирдарё', 'syrdarya'),
  ('Сурхондарё', 'surkhandarya'),
  ('Фарғона', 'fergana'),
  ('Хоразм', 'khorezm'),
  ('Қорақалпоғистон', 'karakalpakstan');

UPDATE "Item" i SET "city" = m.id FROM region_map m WHERE i."city" = m.old;
UPDATE "User" u SET "city" = m.id FROM region_map m WHERE u."city" = m.old;
DROP TABLE region_map;
