-- Rollback for 20261282000004_notify_phase1. Drops only what the migration
-- created; no existing table is touched.
DROP INDEX IF EXISTS "PendingPush_sentAt_notBefore_idx";
DROP TABLE IF EXISTS "PendingPush";
DROP TABLE IF EXISTS "NotifyWatchCursor";
