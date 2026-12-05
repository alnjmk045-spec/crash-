-- ROLLBACK for 20261260000000_staff_stage2
--
-- Drops exactly what the forward migration created, children before parents, so
-- running it restores the database to the state it had before stage 2. It does
-- not touch any table that existed before this migration.
--
-- Run with: psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f rollback.sql
--
-- What is lost: every leave request, warning, promotion, review, work-history
-- line, staff task, internal chat message and staff notification. Nothing else.

BEGIN;

DROP TABLE IF EXISTS "StaffNotification";
DROP TABLE IF EXISTS "StaffMessage";
DROP TABLE IF EXISTS "StaffChannelMember";
DROP TABLE IF EXISTS "StaffChannel";
DROP TABLE IF EXISTS "StaffTask";
DROP TABLE IF EXISTS "StaffWorkHistory";
DROP TABLE IF EXISTS "StaffReview";
DROP TABLE IF EXISTS "StaffPromotion";
DROP TABLE IF EXISTS "StaffWarning";
DROP TABLE IF EXISTS "StaffLeaveRequest";

COMMIT;

-- After running this, delete the migration row so prisma migrate does not
-- believe the migration is still applied:
--   DELETE FROM "_prisma_migrations" WHERE migration_name = '20261260000000_staff_stage2';
