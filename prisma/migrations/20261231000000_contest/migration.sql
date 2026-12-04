-- Time-boxed contests: an admin opens a contest for a date window with a prize
-- for the top N members. The board is computed from the points ledger for that
-- window, so nothing is emitted and no permanent leaderboard is created.
CREATE TABLE IF NOT EXISTS "Contest" (
  "id" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "description" TEXT,
  "prize" TEXT NOT NULL,
  "topN" INTEGER NOT NULL DEFAULT 3,
  "startsAt" TIMESTAMP(3) NOT NULL,
  "endsAt" TIMESTAMP(3) NOT NULL,
  "createdBy" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Contest_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "Contest_endsAt_idx" ON "Contest"("endsAt");
