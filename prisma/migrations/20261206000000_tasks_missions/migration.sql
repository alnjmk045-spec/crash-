ALTER TYPE "PointsReason" ADD VALUE IF NOT EXISTS 'TASK_REWARD';

CREATE TYPE "TaskKind" AS ENUM ('DAILY', 'SPECIAL', 'ONE_TIME');
CREATE TYPE "TaskMetric" AS ENUM ('DAILY_LOGIN', 'WATCH_VIDEOS', 'LIKE_VIDEOS', 'COMMENT_VIDEOS', 'PUBLISH_VIDEO', 'FOLLOW_USERS', 'PLAY_GAMES', 'PLAY_CASINO', 'WATCH_REWARDED_ADS', 'INVITE_FRIENDS');

CREATE TABLE "Task" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "kind" "TaskKind" NOT NULL DEFAULT 'DAILY',
    "metric" "TaskMetric" NOT NULL,
    "titleAr" TEXT NOT NULL,
    "titleEn" TEXT NOT NULL,
    "descriptionAr" TEXT NOT NULL DEFAULT '',
    "descriptionEn" TEXT NOT NULL DEFAULT '',
    "icon" TEXT NOT NULL DEFAULT '🎯',
    "target" INTEGER NOT NULL DEFAULT 1,
    "rewardPoints" INTEGER NOT NULL DEFAULT 10,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "startsAt" TIMESTAMP(3),
    "endsAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Task_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "TaskClaim" (
    "id" TEXT NOT NULL,
    "taskId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "periodKey" TEXT NOT NULL,
    "pointsAwarded" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "TaskClaim_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Task_code_key" ON "Task"("code");
CREATE INDEX "Task_active_kind_sortOrder_idx" ON "Task"("active", "kind", "sortOrder");
CREATE UNIQUE INDEX "TaskClaim_taskId_userId_periodKey_key" ON "TaskClaim"("taskId", "userId", "periodKey");
CREATE INDEX "TaskClaim_userId_createdAt_idx" ON "TaskClaim"("userId", "createdAt");

ALTER TABLE "TaskClaim" ADD CONSTRAINT "TaskClaim_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "Task"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TaskClaim" ADD CONSTRAINT "TaskClaim_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
