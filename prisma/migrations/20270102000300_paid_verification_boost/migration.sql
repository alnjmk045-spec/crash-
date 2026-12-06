-- Paid verification badge and a paid push toward trending.
--
-- Both are bought with points and nothing else. No EGP, no wallet, no casino
-- table is read or written. A rejected verification returns its fee.

ALTER TYPE "PointsReason" ADD VALUE IF NOT EXISTS 'VERIFICATION_FEE';
ALTER TYPE "PointsReason" ADD VALUE IF NOT EXISTS 'VERIFICATION_REFUND';
ALTER TYPE "PointsReason" ADD VALUE IF NOT EXISTS 'BOOST_PURCHASE';
ALTER TYPE "PointsReason" ADD VALUE IF NOT EXISTS 'COMPETITION_SPONSOR';

ALTER TABLE "VerificationRequest" ADD COLUMN IF NOT EXISTS "feePoints" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "VerificationRequest" ADD COLUMN IF NOT EXISTS "feeRefundedAt" TIMESTAMP(3);

CREATE TABLE "ProfileBoost" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "points" INTEGER NOT NULL,
    "startsAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endsAt" TIMESTAMP(3) NOT NULL,
    "cancelledAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ProfileBoost_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "ProfileBoost_endsAt_idx" ON "ProfileBoost"("endsAt");
CREATE INDEX "ProfileBoost_userId_endsAt_idx" ON "ProfileBoost"("userId", "endsAt");
ALTER TABLE "ProfileBoost" ADD CONSTRAINT "ProfileBoost_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- A merchant putting points behind a competition.
CREATE TYPE "SponsorStatus" AS ENUM ('ACTIVE', 'HIDDEN');

CREATE TABLE "CompetitionSponsor" (
    "id" TEXT NOT NULL,
    "contestId" TEXT NOT NULL,
    "sponsorUserId" TEXT NOT NULL,
    "brandName" TEXT NOT NULL,
    "brandUrl" TEXT,
    "pointsCommitted" INTEGER NOT NULL,
    "status" "SponsorStatus" NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CompetitionSponsor_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "CompetitionSponsor_contestId_status_idx" ON "CompetitionSponsor"("contestId", "status");
CREATE INDEX "CompetitionSponsor_sponsorUserId_createdAt_idx" ON "CompetitionSponsor"("sponsorUserId", "createdAt");
ALTER TABLE "CompetitionSponsor" ADD CONSTRAINT "CompetitionSponsor_contestId_fkey" FOREIGN KEY ("contestId") REFERENCES "Contest"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CompetitionSponsor" ADD CONSTRAINT "CompetitionSponsor_sponsorUserId_fkey" FOREIGN KEY ("sponsorUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
