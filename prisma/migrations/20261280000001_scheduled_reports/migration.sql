-- Scheduled reports: a saved report-builder query plus the history of its runs.
-- The dataset key is validated against lib/command/reports DATASETS in code,
-- so no SQL identifier ever comes from this table.
CREATE TABLE "ScheduledReport" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "dataset" TEXT NOT NULL,
  "dimension" TEXT NOT NULL DEFAULT 'day',
  "rangeKey" TEXT NOT NULL DEFAULT '24h',
  "cadence" TEXT NOT NULL DEFAULT 'DAILY',
  "hourLocal" INTEGER NOT NULL DEFAULT 9,
  "enabled" BOOLEAN NOT NULL DEFAULT true,
  "createdBy" TEXT,
  "lastRunAt" TIMESTAMP(3),
  "nextRunAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ScheduledReport_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ScheduledReportRun" (
  "id" TEXT NOT NULL,
  "reportId" TEXT NOT NULL,
  "ranAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "rowCount" INTEGER NOT NULL DEFAULT 0,
  "total" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "summary" JSONB,
  "error" TEXT,
  CONSTRAINT "ScheduledReportRun_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "ScheduledReport_enabled_nextRunAt_idx" ON "ScheduledReport"("enabled", "nextRunAt");
CREATE INDEX "ScheduledReportRun_reportId_ranAt_idx" ON "ScheduledReportRun"("reportId", "ranAt");

ALTER TABLE "ScheduledReportRun"
  ADD CONSTRAINT "ScheduledReportRun_reportId_fkey"
  FOREIGN KEY ("reportId") REFERENCES "ScheduledReport"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Audit actions for the new surface.
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'SCHEDULED_REPORT_CREATE';
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'SCHEDULED_REPORT_UPDATE';
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'SCHEDULED_REPORT_DELETE';
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'SCHEDULED_REPORT_RUN';
