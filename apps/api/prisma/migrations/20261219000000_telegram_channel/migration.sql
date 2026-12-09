-- Telegram канал: эълонларни каналга чиқариш ва канал постлари.
ALTER TABLE "Item" ADD COLUMN "channelMsgId" INTEGER,
ADD COLUMN "channelState" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN "channelTries" INTEGER NOT NULL DEFAULT 0;

-- Аввалдан бор эълонлар каналга оммавий чиқиб кетмасин: фақат бундан кейингилари чиқади.
UPDATE "Item" SET "channelState" = 3;

CREATE INDEX "Item_channelState_status_idx" ON "Item"("channelState", "status");

CREATE TABLE "ChannelPost" (
    "id" TEXT NOT NULL,
    "chatId" BIGINT NOT NULL,
    "messageId" INTEGER NOT NULL,
    "mediaGroupId" TEXT,
    "text" TEXT NOT NULL DEFAULT '',
    "entities" JSONB,
    "photos" TEXT[],
    "media" TEXT,
    "hidden" BOOLEAN NOT NULL DEFAULT false,
    "postedAt" TIMESTAMP(3) NOT NULL,
    "editedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ChannelPost_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ChannelPost_chatId_messageId_key" ON "ChannelPost"("chatId", "messageId");
CREATE INDEX "ChannelPost_hidden_postedAt_idx" ON "ChannelPost"("hidden", "postedAt");
CREATE INDEX "ChannelPost_chatId_mediaGroupId_idx" ON "ChannelPost"("chatId", "mediaGroupId");
