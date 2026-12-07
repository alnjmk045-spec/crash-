-- V4.0 commission engine (Phase 4). Additive only: one enum and two new tables.
-- No existing table, column or row is altered, and nothing here moves money:
-- commission still lands as points through the existing award path, and a
-- disputed row is only ever cancelled while it is still unpaid.

DO $$ BEGIN
  CREATE TYPE "CommissionDisputeStatus" AS ENUM ('OPEN', 'RESOLVED', 'REJECTED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- A partner's own terms. No row means the program defaults apply.
CREATE TABLE IF NOT EXISTS "PartnerCommissionRule" (
    "id" TEXT NOT NULL,
    "partnerId" TEXT NOT NULL,
    "ratesBps" INTEGER[] DEFAULT ARRAY[]::INTEGER[],
    "monthlyCapPoints" INTEGER,
    "note" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PartnerCommissionRule_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "PartnerCommissionRule_partnerId_key" ON "PartnerCommissionRule"("partnerId");

-- A partner contesting one commission row.
CREATE TABLE IF NOT EXISTS "CommissionDispute" (
    "id" TEXT NOT NULL,
    "entryId" TEXT NOT NULL,
    "openedById" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "status" "CommissionDisputeStatus" NOT NULL DEFAULT 'OPEN',
    "resolvedById" TEXT,
    "resolvedAt" TIMESTAMP(3),
    "resolutionNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CommissionDispute_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "CommissionDispute_status_createdAt_idx" ON "CommissionDispute"("status", "createdAt");
CREATE INDEX IF NOT EXISTS "CommissionDispute_entryId_idx" ON "CommissionDispute"("entryId");

DO $$ BEGIN
  ALTER TABLE "PartnerCommissionRule" ADD CONSTRAINT "PartnerCommissionRule_partnerId_fkey" FOREIGN KEY ("partnerId") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "CommissionDispute" ADD CONSTRAINT "CommissionDispute_entryId_fkey" FOREIGN KEY ("entryId") REFERENCES "CommissionEntry"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
