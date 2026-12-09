-- Каналдаги эълон постига ёзилган изоҳларни эълонга боғлаш учун.
ALTER TABLE "Item" ADD COLUMN "channelGroupId" BIGINT,
ADD COLUMN "channelThreadId" INTEGER;

CREATE INDEX "Item_channelMsgId_idx" ON "Item"("channelMsgId");
CREATE INDEX "Item_channelGroupId_channelThreadId_idx" ON "Item"("channelGroupId", "channelThreadId");
