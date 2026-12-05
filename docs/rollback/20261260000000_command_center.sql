-- Rollback for prisma/migrations/20261260000000_command_center
--
-- The migration only creates tables and indexes; it never alters or drops
-- anything that existed before it. Dropping these tables removes exactly what
-- the migration added and touches no earlier data.
--
-- Run with: psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f this-file.sql

BEGIN;

DROP TABLE IF EXISTS
  "CommandLayout",
  "FraudSignal",
  "BackupRun",
  "MaintenanceWindow",
  "FeatureFlag"
CASCADE;

-- Prisma's ledger: forget the migration so a later deploy can re-apply it.
DELETE FROM "_prisma_migrations"
WHERE "migration_name" = '20261260000000_command_center';

COMMIT;
