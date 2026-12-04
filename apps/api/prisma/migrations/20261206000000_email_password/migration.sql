-- CreateEnum
CREATE TYPE "EmailTokenKind" AS ENUM ('RESET', 'VERIFY');

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "emailVerified" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "passwordHash" TEXT;

-- Эски (Google) почталар: кичик ҳарфга ўтказамиз ва тасдиқланган деб белгилаймиз (уларни Google тасдиқлаган).
UPDATE "User" SET "email" = lower(trim("email")), "emailVerified" = true WHERE "email" IS NOT NULL;
-- Бир хил почта иккита ҳисобда бўлса (жуда кам), кейингисидан почтани оламиз — уникал индекс қурилиши учун.
UPDATE "User" u SET "email" = NULL, "emailVerified" = false
WHERE u."email" IS NOT NULL AND EXISTS (
  SELECT 1 FROM "User" o WHERE o."email" = u."email" AND (o."createdAt", o."id") < (u."createdAt", u."id")
);

-- CreateTable
CREATE TABLE "EmailToken" (
    "id" TEXT NOT NULL,
    "kind" "EmailTokenKind" NOT NULL,
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "usedAt" TIMESTAMP(3),

    CONSTRAINT "EmailToken_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "EmailToken_userId_kind_createdAt_idx" ON "EmailToken"("userId", "kind", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- AddForeignKey
ALTER TABLE "EmailToken" ADD CONSTRAINT "EmailToken_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
