-- Affiliate product links: a member shares a link, clicks and confirmed
-- conversions are tracked per member, and a confirmed conversion pays points.
-- No EGP is moved by anything here.

ALTER TYPE "PointsReason" ADD VALUE IF NOT EXISTS 'AFFILIATE_EARNING';

CREATE TYPE "AffiliateEarningStatus" AS ENUM ('PENDING', 'CONFIRMED', 'REJECTED');

CREATE TABLE "AffiliateProduct" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "merchant" TEXT NOT NULL,
    "titleAr" TEXT NOT NULL,
    "descriptionAr" TEXT,
    "imageUrl" TEXT,
    "targetUrl" TEXT NOT NULL,
    "category" TEXT,
    "rewardPoints" INTEGER NOT NULL DEFAULT 500,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AffiliateProduct_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "AffiliateProduct_slug_key" ON "AffiliateProduct"("slug");
CREATE INDEX "AffiliateProduct_active_sortOrder_idx" ON "AffiliateProduct"("active", "sortOrder");

CREATE TABLE "AffiliateLink" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "clicks" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AffiliateLink_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "AffiliateLink_code_key" ON "AffiliateLink"("code");
CREATE UNIQUE INDEX "AffiliateLink_userId_productId_key" ON "AffiliateLink"("userId", "productId");
CREATE INDEX "AffiliateLink_userId_createdAt_idx" ON "AffiliateLink"("userId", "createdAt");
ALTER TABLE "AffiliateLink" ADD CONSTRAINT "AffiliateLink_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AffiliateLink" ADD CONSTRAINT "AffiliateLink_productId_fkey" FOREIGN KEY ("productId") REFERENCES "AffiliateProduct"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "AffiliateClick" (
    "id" TEXT NOT NULL,
    "linkId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "referrer" TEXT,
    CONSTRAINT "AffiliateClick_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "AffiliateClick_linkId_createdAt_idx" ON "AffiliateClick"("linkId", "createdAt");
ALTER TABLE "AffiliateClick" ADD CONSTRAINT "AffiliateClick_linkId_fkey" FOREIGN KEY ("linkId") REFERENCES "AffiliateLink"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "AffiliateEarning" (
    "id" TEXT NOT NULL,
    "linkId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "points" INTEGER NOT NULL,
    "externalRef" TEXT NOT NULL,
    "status" "AffiliateEarningStatus" NOT NULL DEFAULT 'PENDING',
    "note" TEXT,
    "confirmedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AffiliateEarning_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "AffiliateEarning_externalRef_key" ON "AffiliateEarning"("externalRef");
CREATE INDEX "AffiliateEarning_userId_status_idx" ON "AffiliateEarning"("userId", "status");
CREATE INDEX "AffiliateEarning_status_createdAt_idx" ON "AffiliateEarning"("status", "createdAt");
ALTER TABLE "AffiliateEarning" ADD CONSTRAINT "AffiliateEarning_linkId_fkey" FOREIGN KEY ("linkId") REFERENCES "AffiliateLink"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AffiliateEarning" ADD CONSTRAINT "AffiliateEarning_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Starter catalogue: real destinations from programmes that accept new
-- affiliates. The payout only lands once the merchant confirms a conversion.
INSERT INTO "AffiliateProduct" ("id", "slug", "merchant", "titleAr", "descriptionAr", "targetUrl", "category", "rewardPoints", "sortOrder") VALUES
  ('aff_amazon_books', 'amazon-books',   'Amazon',  'كتب وإلكترونيات', 'اختار كتاب أو جهاز وشارك اللينك بتاعك. النقاط بتتحسب بعد ما الشريك يأكد الطلب.', 'https://www.amazon.eg/', 'كتب', 500, 10),
  ('aff_booking',      'booking-hotels', 'Booking', 'حجز فنادق',        'أي حد بيحجز فندق من لينكك، وانت بتاخد نقاط بعد تأكيد الحجز والإقامة.',            'https://www.booking.com/', 'سفر', 1200, 20),
  ('aff_noon',         'noon-electronics', 'noon',  'موبايلات وإلكترونيات', 'أجهزة وملحقات من نون. اللينك بيشتغل من أي مكان في مصر.',                        'https://www.noon.com/egypt-ar/', 'إلكترونيات', 700, 30)
ON CONFLICT ("slug") DO NOTHING;
