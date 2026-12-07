-- V4.0 phase 6 groundwork: the partner's thread with the partner desk.
-- Additive only: one new table and its indexes. No existing row is touched.

CREATE TABLE IF NOT EXISTS "PartnerMessage" (
    "id" TEXT NOT NULL,
    "partnerId" TEXT NOT NULL,
    "authorRole" TEXT NOT NULL,
    "authorId" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "readAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PartnerMessage_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "PartnerMessage_partnerId_createdAt_idx" ON "PartnerMessage"("partnerId", "createdAt");
CREATE INDEX IF NOT EXISTS "PartnerMessage_authorRole_readAt_idx" ON "PartnerMessage"("authorRole", "readAt");

DO $$ BEGIN
  ALTER TABLE "PartnerMessage" ADD CONSTRAINT "PartnerMessage_partnerId_fkey" FOREIGN KEY ("partnerId") REFERENCES "Partner"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
