-- CreateEnum
CREATE TYPE "PromotionKind" AS ENUM ('FEATURED', 'VERIFIED_BADGE', 'UPLOAD_SLOTS', 'BANNER_SLOT');

-- CreateEnum
CREATE TYPE "PromotionPriceKind" AS ENUM ('POINTS', 'CASH');

-- CreateEnum
CREATE TYPE "PromotionOrderStatus" AS ENUM ('AWAITING_PAYMENT', 'ACTIVE', 'EXPIRED', 'CANCELED');

-- AlterEnum
ALTER TYPE "PointsReason" ADD VALUE 'PROMOTION_PURCHASE';

-- CreateTable
CREATE TABLE "PromotionProduct" (
    "id" TEXT NOT NULL,
    "kind" "PromotionKind" NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "priceKind" "PromotionPriceKind" NOT NULL DEFAULT 'POINTS',
    "pricePoints" INTEGER NOT NULL DEFAULT 0,
    "priceCents" INTEGER NOT NULL DEFAULT 0,
    "currency" TEXT NOT NULL DEFAULT 'EGP',
    "durationDays" INTEGER NOT NULL DEFAULT 7,
    "stock" INTEGER,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PromotionProduct_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PromotionOrder" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "kind" "PromotionKind" NOT NULL,
    "priceKind" "PromotionPriceKind" NOT NULL,
    "pricePoints" INTEGER NOT NULL,
    "priceCents" INTEGER NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'EGP',
    "durationDays" INTEGER NOT NULL,
    "status" "PromotionOrderStatus" NOT NULL DEFAULT 'ACTIVE',
    "targetType" TEXT,
    "targetId" TEXT,
    "startsAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endsAt" TIMESTAMP(3) NOT NULL,
    "ledgerId" TEXT,
    "grantedBy" TEXT,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PromotionOrder_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PromotionProduct_active_sortOrder_idx" ON "PromotionProduct"("active", "sortOrder");

-- CreateIndex
CREATE INDEX "PromotionOrder_status_endsAt_idx" ON "PromotionOrder"("status", "endsAt");

-- CreateIndex
CREATE INDEX "PromotionOrder_userId_status_idx" ON "PromotionOrder"("userId", "status");

-- CreateIndex
CREATE INDEX "PromotionOrder_kind_status_endsAt_idx" ON "PromotionOrder"("kind", "status", "endsAt");

-- AddForeignKey
ALTER TABLE "PromotionOrder" ADD CONSTRAINT "PromotionOrder_productId_fkey" FOREIGN KEY ("productId") REFERENCES "PromotionProduct"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PromotionOrder" ADD CONSTRAINT "PromotionOrder_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
