-- Per-route request counters: one row per normalized route per hour. Additive.
-- Rollback: DROP TABLE "RequestMetric";
CREATE TABLE "RequestMetric" (
  "id"        TEXT NOT NULL,
  "route"     TEXT NOT NULL,
  "hourStart" TIMESTAMP(3) NOT NULL,
  "count"     INTEGER NOT NULL DEFAULT 0,
  "totalMs"   INTEGER NOT NULL DEFAULT 0,
  "maxMs"     INTEGER NOT NULL DEFAULT 0,
  "errors"    INTEGER NOT NULL DEFAULT 0,
  CONSTRAINT "RequestMetric_pkey" PRIMARY KEY ("id")
);

-- The unique key is what makes the hourly upsert safe: two requests in the same
-- minute cannot create two rows.
CREATE UNIQUE INDEX "RequestMetric_route_hourStart_key" ON "RequestMetric"("route", "hourStart");
CREATE INDEX "RequestMetric_hourStart_idx" ON "RequestMetric"("hourStart");
