-- Daily return nudge + funnel counters.
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "dailyReminder" BOOLEAN NOT NULL DEFAULT true;

CREATE TABLE IF NOT EXISTS "NudgeLog" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "day" TEXT NOT NULL,
    "channel" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "NudgeLog_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "NudgeLog_userId_day_key" ON "NudgeLog"("userId", "day");

CREATE TABLE IF NOT EXISTS "DailyMetric" (
    "day" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "DailyMetric_pkey" PRIMARY KEY ("day", "name")
);
