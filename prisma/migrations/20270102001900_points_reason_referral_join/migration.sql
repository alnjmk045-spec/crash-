-- The joining gift gets its own ledger reason, so an invited account's history
-- says what the 100 points were for and the award is auditable apart from the
-- inviter's referral rows. Additive only: existing REFERRAL rows are untouched.
ALTER TYPE "PointsReason" ADD VALUE IF NOT EXISTS 'REFERRAL_JOIN';

-- ROLLBACK
-- Postgres cannot drop a single enum value. Reverting the application change
-- leaves the value unused; no row is rewritten by this migration.
