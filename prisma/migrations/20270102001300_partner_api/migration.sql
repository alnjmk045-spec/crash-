-- V4.0 phase 7: partner API keys, signed webhooks and the request log.
-- Additive only: three new tables and their indexes. No existing row is touched,
-- and nothing here moves points, chips or money.

CREATE TABLE IF NOT EXISTS "PartnerApiKey" (
    "id" TEXT NOT NULL,
    "partnerId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "prefix" TEXT NOT NULL,
    "keyHash" TEXT NOT NULL,
    "scopes" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "lastUsedAt" TIMESTAMP(3),
    "revokedAt" TIMESTAMP(3),
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PartnerApiKey_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "PartnerApiKey_keyHash_key" ON "PartnerApiKey"("keyHash");
CREATE INDEX IF NOT EXISTS "PartnerApiKey_partnerId_revokedAt_idx" ON "PartnerApiKey"("partnerId", "revokedAt");

CREATE TABLE IF NOT EXISTS "PartnerWebhook" (
    "id" TEXT NOT NULL,
    "partnerId" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "secretEnc" TEXT NOT NULL,
    "events" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "active" BOOLEAN NOT NULL DEFAULT true,
    "failureCount" INTEGER NOT NULL DEFAULT 0,
    "lastDeliveryAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PartnerWebhook_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "PartnerWebhook_partnerId_active_idx" ON "PartnerWebhook"("partnerId", "active");

CREATE TABLE IF NOT EXISTS "PartnerApiLog" (
    "id" TEXT NOT NULL,
    "keyId" TEXT,
    "partnerId" TEXT,
    "method" TEXT NOT NULL,
    "path" TEXT NOT NULL,
    "status" INTEGER NOT NULL,
    "durationMs" INTEGER NOT NULL,
    "ipHash" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PartnerApiLog_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "PartnerApiLog_createdAt_idx" ON "PartnerApiLog"("createdAt");
CREATE INDEX IF NOT EXISTS "PartnerApiLog_keyId_createdAt_idx" ON "PartnerApiLog"("keyId", "createdAt");

-- New audit actions for key and webhook changes.
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'PARTNER_KEY_CREATE';
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'PARTNER_KEY_REVOKE';
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'PARTNER_WEBHOOK_CREATE';
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'PARTNER_WEBHOOK_DELETE';

DO $$ BEGIN
  ALTER TABLE "PartnerApiKey" ADD CONSTRAINT "PartnerApiKey_partnerId_fkey" FOREIGN KEY ("partnerId") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "PartnerWebhook" ADD CONSTRAINT "PartnerWebhook_partnerId_fkey" FOREIGN KEY ("partnerId") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
