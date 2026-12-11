-- A waiting top-up request ages out instead of blocking the member for good.
ALTER TYPE "TopUpStatus" ADD VALUE IF NOT EXISTS 'EXPIRED';

-- Make the buy rate a stored row, so the owner sees and edits a real number
-- rather than a default that lives in code. The value is what the platform
-- already charges (12 EGP per 1,000 points), so the price itself does not
-- change here; only where it is kept.
INSERT INTO "Setting" ("key", "value", "updatedAt")
VALUES ('topupEgpPer1000Points', '12'::jsonb, CURRENT_TIMESTAMP)
ON CONFLICT ("key") DO NOTHING;
