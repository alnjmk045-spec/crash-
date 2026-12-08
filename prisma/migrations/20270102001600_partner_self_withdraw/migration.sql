-- Partner agreement clause 9 - a partner can stop their own participation.
--
-- Additive only: one enum value on PartnerStatus and one nullable timestamp.
-- No existing row changes meaning, no index or constraint is touched.
ALTER TYPE "PartnerStatus" ADD VALUE IF NOT EXISTS 'WITHDRAWN';

ALTER TABLE "Partner" ADD COLUMN IF NOT EXISTS "withdrawnAt" TIMESTAMP(3);
