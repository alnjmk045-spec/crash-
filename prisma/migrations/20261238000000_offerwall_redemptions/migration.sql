DO $$
BEGIN
  CREATE TYPE "OfferwallRedemptionKind" AS ENUM ('VIP_MONTH', 'STORE_DISCOUNT');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  CREATE TYPE "OfferwallRedemptionStatus" AS ENUM ('PENDING', 'APPLIED', 'CANCELED');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS "OfferwallRedemption" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "kind" "OfferwallRedemptionKind" NOT NULL,
    "credits" INTEGER NOT NULL,
    "status" "OfferwallRedemptionStatus" NOT NULL DEFAULT 'PENDING',
    "orderId" TEXT,
    "note" TEXT,
    "meta" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "appliedAt" TIMESTAMP(3),
    "appliedBy" TEXT,

    CONSTRAINT "OfferwallRedemption_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "OfferwallRedemption_status_createdAt_idx"
  ON "OfferwallRedemption"("status", "createdAt");
CREATE INDEX IF NOT EXISTS "OfferwallRedemption_userId_createdAt_idx"
  ON "OfferwallRedemption"("userId", "createdAt");

DO $$
BEGIN
  ALTER TABLE "OfferwallRedemption"
    ADD CONSTRAINT "OfferwallRedemption_userId_fkey" FOREIGN KEY ("userId")
    REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE "StoreOrder" ADD COLUMN IF NOT EXISTS "discountCents" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "StoreOrder" ADD COLUMN IF NOT EXISTS "creditsUsed" INTEGER NOT NULL DEFAULT 0;
