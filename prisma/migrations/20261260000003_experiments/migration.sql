-- FORTRESS V4.0 — EXPERIMENTS.
-- Additive only: two new tables, no change to any existing table, column or enum.
-- Rollback: see rollback.sql next to this file.

CREATE TABLE "Experiment" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "hypothesis" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "variants" TEXT[] DEFAULT ARRAY['control', 'treatment']::TEXT[],
    "split" INTEGER[] DEFAULT ARRAY[50, 50]::INTEGER[],
    "metric" TEXT NOT NULL DEFAULT 'signups',
    "startsAt" TIMESTAMP(3),
    "endsAt" TIMESTAMP(3),
    "createdBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Experiment_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Experiment_key_key" ON "Experiment"("key");
CREATE INDEX "Experiment_status_idx" ON "Experiment"("status");

CREATE TABLE "ExperimentExposure" (
    "id" TEXT NOT NULL,
    "experimentId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "variant" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ExperimentExposure_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ExperimentExposure_experimentId_userId_key" ON "ExperimentExposure"("experimentId", "userId");
CREATE INDEX "ExperimentExposure_experimentId_variant_idx" ON "ExperimentExposure"("experimentId", "variant");

ALTER TABLE "ExperimentExposure" ADD CONSTRAINT "ExperimentExposure_experimentId_fkey"
    FOREIGN KEY ("experimentId") REFERENCES "Experiment"("id") ON DELETE CASCADE ON UPDATE CASCADE;
