-- AutoPilot: AI-driven automatic broadcasting engine

DO $$ BEGIN
  CREATE TYPE "AutoPilotStatus" AS ENUM ('ACTIVE', 'PAUSED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "AutoPilotKind" AS ENUM ('VIDEO', 'OFFER', 'TIP', 'MILESTONE');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS "AutoPilot" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "kind" "AutoPilotKind" NOT NULL DEFAULT 'VIDEO',
    "status" "AutoPilotStatus" NOT NULL DEFAULT 'ACTIVE',
    "minFollowers" INTEGER NOT NULL DEFAULT 1000,
    "includeAdmins" BOOLEAN NOT NULL DEFAULT true,
    "activeWithinDays" INTEGER NOT NULL DEFAULT 0,
    "toChannel" BOOLEAN NOT NULL DEFAULT true,
    "toInApp" BOOLEAN NOT NULL DEFAULT true,
    "toPush" BOOLEAN NOT NULL DEFAULT false,
    "toTelegramDm" BOOLEAN NOT NULL DEFAULT false,
    "everyHours" INTEGER NOT NULL DEFAULT 6,
    "maxPerDay" INTEGER NOT NULL DEFAULT 6,
    "quietStart" INTEGER NOT NULL DEFAULT 23,
    "quietEnd" INTEGER NOT NULL DEFAULT 8,
    "lastRunAt" TIMESTAMP(3),
    "nextRunAt" TIMESTAMP(3),
    "sentToday" INTEGER NOT NULL DEFAULT 0,
    "sentTodayDate" TEXT,
    "tone" TEXT NOT NULL DEFAULT 'energetic',
    "ctaText" TEXT NOT NULL DEFAULT 'افتح المنصة الآن',
    "ctaLink" TEXT NOT NULL DEFAULT '/',
    "variant" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AutoPilot_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "AutoPilotLog" (
    "id" TEXT NOT NULL,
    "autopilotId" TEXT,
    "kind" "AutoPilotKind" NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "link" TEXT,
    "audience" INTEGER NOT NULL DEFAULT 0,
    "inAppSent" INTEGER NOT NULL DEFAULT 0,
    "pushSent" INTEGER NOT NULL DEFAULT 0,
    "dmSent" INTEGER NOT NULL DEFAULT 0,
    "channelSent" BOOLEAN NOT NULL DEFAULT false,
    "trigger" TEXT NOT NULL DEFAULT 'cron',
    "variant" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AutoPilotLog_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "AutoPilot_status_nextRunAt_idx" ON "AutoPilot"("status", "nextRunAt");
CREATE INDEX IF NOT EXISTS "AutoPilotLog_createdAt_idx" ON "AutoPilotLog"("createdAt");
CREATE INDEX IF NOT EXISTS "AutoPilotLog_autopilotId_createdAt_idx" ON "AutoPilotLog"("autopilotId", "createdAt");

DO $$ BEGIN
  ALTER TABLE "AutoPilotLog"
    ADD CONSTRAINT "AutoPilotLog_autopilotId_fkey"
    FOREIGN KEY ("autopilotId") REFERENCES "AutoPilot"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Audit actions for AutoPilot (idempotent; safe to re-run)
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'AUTOPILOT_CREATE';
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'AUTOPILOT_UPDATE';
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'AUTOPILOT_DELETE';
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'AUTOPILOT_RUN';
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'AUTOPILOT_CHANNEL_SET';
