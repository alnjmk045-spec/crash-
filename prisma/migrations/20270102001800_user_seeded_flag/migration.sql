-- Seeded filler accounts must never appear on a public surface.
--
-- The flag is the marker, so nothing has to guess from a username prefix at
-- query time. The backfill marks exactly the rows the existing display filter
-- already treated as generated: the follower fixtures on the
-- followers.fortress.local domain, the seed creators on fortress.local, and the
-- reserved example and test domains that test runs leave behind.
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "seeded" BOOLEAN NOT NULL DEFAULT false;

UPDATE "User"
SET "seeded" = true
WHERE "email" LIKE '%fortress.local'
   OR "email" LIKE '%.test'
   OR "email" LIKE '%.example'
   OR "email" LIKE '%@example.com'
   OR "email" LIKE '%@example.org'
   OR "email" LIKE '%@example.net'
   OR "username" LIKE 'fan\_%';

CREATE INDEX IF NOT EXISTS "User_seeded_idx" ON "User"("seeded");
