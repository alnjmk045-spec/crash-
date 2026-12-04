-- Internal digital-services store. Manual money only: a member requests a
-- product, pays the owner directly outside the platform, and root marks the
-- order paid. The platform commission is recorded on the order for the books.
DO $$ BEGIN
  CREATE TYPE "StoreOrderStatus" AS ENUM ('REQUESTED', 'PAID', 'DELIVERED', 'CANCELED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS "StoreProduct" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "description" TEXT,
  "priceCents" INTEGER NOT NULL,
  "currency" TEXT NOT NULL DEFAULT 'EGP',
  "commissionPercent" INTEGER NOT NULL DEFAULT 20,
  "active" BOOLEAN NOT NULL DEFAULT true,
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "StoreProduct_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "StoreProduct_active_sortOrder_idx" ON "StoreProduct"("active", "sortOrder");

CREATE TABLE IF NOT EXISTS "StoreOrder" (
  "id" TEXT NOT NULL,
  "productId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "priceCents" INTEGER NOT NULL,
  "commissionCents" INTEGER NOT NULL,
  "currency" TEXT NOT NULL DEFAULT 'EGP',
  "status" "StoreOrderStatus" NOT NULL DEFAULT 'REQUESTED',
  "note" TEXT,
  "reference" TEXT,
  "reviewedBy" TEXT,
  "reviewedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "StoreOrder_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "StoreOrder_productId_fkey" FOREIGN KEY ("productId") REFERENCES "StoreProduct"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "StoreOrder_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "StoreOrder_status_createdAt_idx" ON "StoreOrder"("status", "createdAt");
CREATE INDEX IF NOT EXISTS "StoreOrder_userId_idx" ON "StoreOrder"("userId");
