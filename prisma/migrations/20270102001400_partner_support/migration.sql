-- V4.0 phase 7: the desk request that rides on the partner's existing thread.
-- Additive: one new table. Messages stay in PartnerMessage; nothing here
-- touches points, balances or partner status.

CREATE TABLE IF NOT EXISTS "PartnerSupport" (
    "id" TEXT NOT NULL,
    "partnerId" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'OPEN',
    "ownerId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PartnerSupport_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "PartnerSupport_partnerId_key" ON "PartnerSupport"("partnerId");
CREATE INDEX IF NOT EXISTS "PartnerSupport_status_updatedAt_idx" ON "PartnerSupport"("status", "updatedAt");

DO $$ BEGIN
  ALTER TABLE "PartnerSupport" ADD CONSTRAINT "PartnerSupport_partnerId_fkey" FOREIGN KEY ("partnerId") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
