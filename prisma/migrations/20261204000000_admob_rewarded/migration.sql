-- AdMob rewarded ads: points reason + verified-claim ledger.
ALTER TYPE "PointsReason" ADD VALUE IF NOT EXISTS 'AD_REWARDED';

CREATE TABLE "AdRewardClaim" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "transactionId" TEXT NOT NULL,
    "adUnit" TEXT,
    "adNetwork" TEXT,
    "rewardAmount" INTEGER NOT NULL DEFAULT 0,
    "rewardItem" TEXT,
    "pointsAwarded" INTEGER NOT NULL DEFAULT 0,
    "platform" TEXT NOT NULL DEFAULT 'android',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AdRewardClaim_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "AdRewardClaim_transactionId_key" ON "AdRewardClaim"("transactionId");
CREATE INDEX "AdRewardClaim_userId_createdAt_idx" ON "AdRewardClaim"("userId", "createdAt");

ALTER TABLE "AdRewardClaim" ADD CONSTRAINT "AdRewardClaim_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
