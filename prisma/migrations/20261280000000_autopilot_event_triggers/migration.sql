-- Event triggers for the existing AutoPilot engine.
-- A rule with triggerEvent set only fires when the platform actually recorded
-- that change inside the look-back window; NULL keeps the old time-based rule.
CREATE TYPE "AutoPilotEvent" AS ENUM (
  'USER_SIGNUP',
  'VIDEO_PUBLISHED',
  'PAYOUT_REQUESTED',
  'TICKET_OPENED',
  'REPORT_FILED',
  'EARNINGS_APPROVED'
);

ALTER TABLE "AutoPilot"
  ADD COLUMN "triggerEvent" "AutoPilotEvent",
  ADD COLUMN "triggerThreshold" INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN "triggerWindowHours" INTEGER NOT NULL DEFAULT 24,
  ADD COLUMN "triggerOnce" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "triggerFiredAt" TIMESTAMP(3),
  ADD COLUMN "triggerLastCount" INTEGER;
