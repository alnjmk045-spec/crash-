-- Autopilot audience scope (V4.0).
-- Additive: one new enum and one new column with a default, no existing column
-- or row is altered. A STAFF notice can only ever resolve to staff accounts.
-- Rollback: docs/rollback/20261270000000_autopilot_audience.sql

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'AutoPilotAudience') THEN
    CREATE TYPE "AutoPilotAudience" AS ENUM ('EVERYONE', 'CREATORS', 'STAFF');
  END IF;
END $$;

ALTER TABLE "AutoPilot"
  ADD COLUMN IF NOT EXISTS "audience" "AutoPilotAudience" NOT NULL DEFAULT 'EVERYONE';
