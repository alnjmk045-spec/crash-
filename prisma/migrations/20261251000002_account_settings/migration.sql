-- Account and settings surface (V4.0 section four).
-- Purely additive: five new Profile columns, four new User columns and one new
-- table. No existing column, table or index is altered.
-- Reverse (rollback) SQL is listed at the bottom of this file.

ALTER TABLE "Profile" ADD COLUMN "timezone" TEXT NOT NULL DEFAULT 'Africa/Cairo';
ALTER TABLE "Profile" ADD COLUMN "profileVisible" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "Profile" ADD COLUMN "searchVisible" BOOLEAN NOT NULL DEFAULT true;

ALTER TABLE "User" ADD COLUMN "notifyPush" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "User" ADD COLUMN "notifyTelegram" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "User" ADD COLUMN "notifyCommunity" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "User" ADD COLUMN "notifyRewards" BOOLEAN NOT NULL DEFAULT true;

CREATE TYPE "DeletionRequestStatus" AS ENUM ('PENDING', 'CANCELED', 'COMPLETED');

CREATE TABLE "AccountDeletionRequest" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "reason" TEXT,
    "status" "DeletionRequestStatus" NOT NULL DEFAULT 'PENDING',
    "requestedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "executeAfter" TIMESTAMP(3) NOT NULL,
    "canceledAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AccountDeletionRequest_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "AccountDeletionRequest_userId_key" ON "AccountDeletionRequest"("userId");
CREATE INDEX "AccountDeletionRequest_status_executeAfter_idx" ON "AccountDeletionRequest"("status", "executeAfter");

ALTER TABLE "AccountDeletionRequest" ADD CONSTRAINT "AccountDeletionRequest_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- ROLLBACK (safe, additive migration): run these to undo this migration.
-- DROP TABLE IF EXISTS "AccountDeletionRequest" CASCADE;
-- DROP TYPE IF EXISTS "DeletionRequestStatus";
-- ALTER TABLE "User" DROP COLUMN IF EXISTS "notifyPush";
-- ALTER TABLE "User" DROP COLUMN IF EXISTS "notifyTelegram";
-- ALTER TABLE "User" DROP COLUMN IF EXISTS "notifyCommunity";
-- ALTER TABLE "User" DROP COLUMN IF EXISTS "notifyRewards";
-- ALTER TABLE "Profile" DROP COLUMN IF EXISTS "timezone";
-- ALTER TABLE "Profile" DROP COLUMN IF EXISTS "profileVisible";
-- ALTER TABLE "Profile" DROP COLUMN IF EXISTS "searchVisible";
