-- Бир марталик: канал очилганда энг янги 2 та эълонни каналга чиқариш навбатига қўйиш
-- (эгаси сўраган). Бошқа базаларда бу эълонлар бўлмаса — ҳеч нарса ўзгармайди.
UPDATE "Item"
SET "channelState" = 0, "channelTries" = 0
WHERE "id" IN ('cmxf3k4r20001kr22iysdoij9', 'cmxev21k30005lw24yz8wqb5j')
  AND "status" = 'ACTIVE'
  AND "channelMsgId" IS NULL;
