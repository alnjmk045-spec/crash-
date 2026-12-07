-- V4.0 partner links (Phase 3). Additive only: one new table for extra shareable
-- codes under a partner. No existing table, column or row is altered, and nothing
-- here touches a wallet, deposit, withdrawal, payout or points balance.

-- CreateTable
CREATE TABLE IF NOT EXISTS "PartnerInviteCode" (
    "id" TEXT NOT NULL,
    "partnerId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "label" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "uses" INTEGER NOT NULL DEFAULT 0,
    "lastUsedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PartnerInviteCode_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "PartnerInviteCode_code_key" ON "PartnerInviteCode"("code");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "PartnerInviteCode_partnerId_active_idx" ON "PartnerInviteCode"("partnerId", "active");

-- AddForeignKey
DO $$ BEGIN ALTER TABLE "PartnerInviteCode" ADD CONSTRAINT "PartnerInviteCode_partnerId_fkey" FOREIGN KEY ("partnerId") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;

