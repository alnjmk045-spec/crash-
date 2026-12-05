-- Rollback for 20261270000000_autopilot_audience.
-- Restores the schema only. No notification rows are touched either way.
ALTER TABLE "AutoPilot" DROP COLUMN IF EXISTS "audience";
DROP TYPE IF EXISTS "AutoPilotAudience";
