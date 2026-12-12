-- «Хабар бер»: сақланган қидирувлар. Мавжуд эълонлар текширилган ҳисобланади (эски эълонлар ҳақида хабар бормайди).
ALTER TABLE "Item" ADD COLUMN "alertState" INTEGER NOT NULL DEFAULT 0;
UPDATE "Item" SET "alertState" = 1;
CREATE INDEX "Item_alertState_status_idx" ON "Item"("alertState", "status");

CREATE TABLE "SavedSearch" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "q" TEXT NOT NULL DEFAULT '',
    "category" TEXT,
    "cities" TEXT[],
    "free" BOOLEAN NOT NULL DEFAULT false,
    "sentCount" INTEGER NOT NULL DEFAULT 0,
    "windowAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "SavedSearch_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "SavedSearch_userId_idx" ON "SavedSearch"("userId");
ALTER TABLE "SavedSearch" ADD CONSTRAINT "SavedSearch_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
