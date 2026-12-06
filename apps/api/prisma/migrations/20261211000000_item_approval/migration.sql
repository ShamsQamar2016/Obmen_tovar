-- AlterEnum
ALTER TYPE "ItemStatus" ADD VALUE 'PENDING';

-- AlterTable
ALTER TABLE "Item" ADD COLUMN "approvedAt" TIMESTAMP(3);
