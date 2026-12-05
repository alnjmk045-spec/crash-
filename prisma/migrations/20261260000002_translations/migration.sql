-- FORTRESS V4.0 — TRANSLATOR overrides.
-- Additive only: one new table, no change to any existing table, column or enum.
-- Rollback: see rollback.sql next to this file.

CREATE TABLE "Translation" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "lang" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "updatedBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Translation_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Translation_key_lang_key" ON "Translation"("key", "lang");
CREATE INDEX "Translation_lang_idx" ON "Translation"("lang");
