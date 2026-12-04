-- One row per member per Cairo day: the claim behind the daily-return funnel
-- counter. Guarded with IF NOT EXISTS because production also takes
-- out-of-band schema changes.
CREATE TABLE IF NOT EXISTS "MemberDay" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "day" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MemberDay_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "MemberDay_userId_day_key" ON "MemberDay"("userId", "day");
CREATE INDEX IF NOT EXISTS "MemberDay_day_idx" ON "MemberDay"("day");

DO $$
BEGIN
  ALTER TABLE "MemberDay"
    ADD CONSTRAINT "MemberDay_userId_fkey" FOREIGN KEY ("userId")
    REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
