-- Rollback for 20261280000001_scheduled_reports.
-- Run history goes with the report definition; nothing else references them.
DROP TABLE IF EXISTS "ScheduledReportRun";
DROP TABLE IF EXISTS "ScheduledReport";

-- Postgres cannot drop individual enum values. The four SCHEDULED_REPORT_*
-- audit actions are left in place: they are inert once the tables are gone,
-- and an unused enum value harms nothing.
