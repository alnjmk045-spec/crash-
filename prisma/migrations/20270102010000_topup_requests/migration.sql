-- CreateEnum
CREATE TYPE "TopUpStatus" AS ENUM ('PENDING', 'PAID', 'REJECTED', 'CANCELED');

-- AlterEnum
ALTER TYPE "PointsReason" ADD VALUE 'TOPUP_CONFIRMED';

-- AlterEnum
ALTER TYPE "AuditAction" ADD VALUE 'TOPUP_REQUEST';
ALTER TYPE "AuditAction" ADD VALUE 'TOPUP_CONFIRM';
ALTER TYPE "AuditAction" ADD VALUE 'TOPUP_REJECT';
ALTER TYPE "AuditAction" ADD VALUE 'TOPUP_CANCEL';

-- CreateTable
CREATE TABLE "TopUpRequest" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "points" INTEGER NOT NULL,
    "amountCents" INTEGER NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'EGP',
    "method" TEXT NOT NULL,
    "reference" TEXT,
    "note" TEXT,
    "status" "TopUpStatus" NOT NULL DEFAULT 'PENDING',
    "reviewerId" TEXT,
    "reviewNote" TEXT,
    "ledgerId" TEXT,
    "decidedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TopUpRequest_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "TopUpRequest_status_createdAt_idx" ON "TopUpRequest"("status", "createdAt");

-- CreateIndex
CREATE INDEX "TopUpRequest_userId_status_idx" ON "TopUpRequest"("userId", "status");

-- AddForeignKey
ALTER TABLE "TopUpRequest" ADD CONSTRAINT "TopUpRequest_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
