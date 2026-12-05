-- Rollback for 20261280000000_autopilot_event_triggers.
-- Drops the trigger block only; existing rules fall back to their time cadence.
ALTER TABLE "AutoPilot"
  DROP COLUMN IF EXISTS "triggerLastCount",
  DROP COLUMN IF EXISTS "triggerFiredAt",
  DROP COLUMN IF EXISTS "triggerOnce",
  DROP COLUMN IF EXISTS "triggerWindowHours",
  DROP COLUMN IF EXISTS "triggerThreshold",
  DROP COLUMN IF EXISTS "triggerEvent";

DROP TYPE IF EXISTS "AutoPilotEvent";
