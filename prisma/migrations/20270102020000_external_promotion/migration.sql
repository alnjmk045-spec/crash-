-- CreateEnum
CREATE TYPE "PromotionNetwork" AS ENUM ('TELEGRAM', 'TIKTOK', 'INSTAGRAM', 'FACEBOOK');

-- CreateEnum
CREATE TYPE "PromotionServiceKind" AS ENUM ('MEMBERS', 'VIEWS', 'FOLLOWERS', 'LIKES');

-- CreateEnum
CREATE TYPE "ExternalOrderStatus" AS ENUM ('AWAITING_PAYMENT', 'PAID', 'SENT_TO_PROVIDER', 'DELIVERED', 'FAILED', 'REFUNDED', 'CANCELED');

-- AlterEnum
ALTER TYPE "PointsReason" ADD VALUE 'EXTERNAL_PROMOTION_PURCHASE';
ALTER TYPE "PointsReason" ADD VALUE 'EXTERNAL_PROMOTION_REFUND';

-- AlterEnum
ALTER TYPE "AuditAction" ADD VALUE 'EXTERNAL_ORDER_PLACE';
ALTER TYPE "AuditAction" ADD VALUE 'EXTERNAL_ORDER_FULFIL';
ALTER TYPE "AuditAction" ADD VALUE 'EXTERNAL_ORDER_FAIL';

-- CreateTable
CREATE TABLE "PromotionService" (
    "id" TEXT NOT NULL,
    "network" "PromotionNetwork" NOT NULL,
    "kind" "PromotionServiceKind" NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "pricePointsPer1000" INTEGER NOT NULL DEFAULT 0,
    "minQuantity" INTEGER NOT NULL DEFAULT 100,
    "maxQuantity" INTEGER NOT NULL DEFAULT 100000,
    "providerCostCents" INTEGER,
    "currency" TEXT NOT NULL DEFAULT 'EGP',
    "providerServiceId" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT false,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PromotionService_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ExternalOrder" (
    "id" TEXT NOT NULL,
    "serviceId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "network" "PromotionNetwork" NOT NULL,
    "kind" "PromotionServiceKind" NOT NULL,
    "target" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "pricePoints" INTEGER NOT NULL,
    "pricePointsPer1000" INTEGER NOT NULL,
    "status" "ExternalOrderStatus" NOT NULL DEFAULT 'PAID',
    "providerOrderId" TEXT,
    "failureReason" TEXT,
    "ledgerId" TEXT,
    "refundLedgerId" TEXT,
    "handledBy" TEXT,
    "note" TEXT,
    "deliveredAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ExternalOrder_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PromotionService_active_sortOrder_idx" ON "PromotionService"("active", "sortOrder");

-- CreateIndex
CREATE UNIQUE INDEX "PromotionService_network_kind_name_key" ON "PromotionService"("network", "kind", "name");

-- CreateIndex
CREATE INDEX "ExternalOrder_status_createdAt_idx" ON "ExternalOrder"("status", "createdAt");

-- CreateIndex
CREATE INDEX "ExternalOrder_userId_status_idx" ON "ExternalOrder"("userId", "status");

-- CreateIndex
CREATE INDEX "ExternalOrder_network_kind_status_idx" ON "ExternalOrder"("network", "kind", "status");

-- AddForeignKey
ALTER TABLE "ExternalOrder" ADD CONSTRAINT "ExternalOrder_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "PromotionService"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExternalOrder" ADD CONSTRAINT "ExternalOrder_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
