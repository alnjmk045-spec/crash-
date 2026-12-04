-- Announcement rules: a written notice, not generated from platform numbers.
ALTER TYPE "AutoPilotKind" ADD VALUE IF NOT EXISTS 'ANNOUNCE';

ALTER TABLE "AutoPilot" ADD COLUMN IF NOT EXISTS "headline" TEXT;
ALTER TABLE "AutoPilot" ADD COLUMN IF NOT EXISTS "message" TEXT;
