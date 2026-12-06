-- Private clubs: a paid group on the platform, separate from the casino module.
-- Members pay points monthly; the platform keeps a share and the owner gets the
-- rest in points. No EGP, no wallet, no casino table is touched.

ALTER TYPE "PointsReason" ADD VALUE IF NOT EXISTS 'CLUB_EARN';
ALTER TYPE "PointsReason" ADD VALUE IF NOT EXISTS 'CLUB_DUES';

CREATE TYPE "ClubGroupStatus" AS ENUM ('ACTIVE', 'PAUSED');
CREATE TYPE "ClubMemberStatus" AS ENUM ('ACTIVE', 'EXPIRED', 'LEFT');

CREATE TABLE "ClubGroup" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "ownerId" TEXT NOT NULL,
    "pricePoints" INTEGER NOT NULL,
    "platformShareBps" INTEGER NOT NULL DEFAULT 2000,
    "memberLimit" INTEGER,
    "status" "ClubGroupStatus" NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ClubGroup_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "ClubGroup_slug_key" ON "ClubGroup"("slug");
CREATE INDEX "ClubGroup_status_createdAt_idx" ON "ClubGroup"("status", "createdAt");
CREATE INDEX "ClubGroup_ownerId_idx" ON "ClubGroup"("ownerId");
ALTER TABLE "ClubGroup" ADD CONSTRAINT "ClubGroup_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "ClubGroupMember" (
    "id" TEXT NOT NULL,
    "groupId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "status" "ClubMemberStatus" NOT NULL DEFAULT 'ACTIVE',
    "joinedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ClubGroupMember_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "ClubGroupMember_groupId_userId_key" ON "ClubGroupMember"("groupId", "userId");
CREATE INDEX "ClubGroupMember_userId_status_idx" ON "ClubGroupMember"("userId", "status");
ALTER TABLE "ClubGroupMember" ADD CONSTRAINT "ClubGroupMember_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "ClubGroup"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ClubGroupMember" ADD CONSTRAINT "ClubGroupMember_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "ClubGroupPayment" (
    "id" TEXT NOT NULL,
    "groupId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "months" INTEGER NOT NULL DEFAULT 1,
    "amountPoints" INTEGER NOT NULL,
    "platformPoints" INTEGER NOT NULL,
    "ownerPoints" INTEGER NOT NULL,
    "periodStart" TIMESTAMP(3) NOT NULL,
    "periodEnd" TIMESTAMP(3) NOT NULL,
    "idempotencyKey" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ClubGroupPayment_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "ClubGroupPayment_idempotencyKey_key" ON "ClubGroupPayment"("idempotencyKey");
CREATE INDEX "ClubGroupPayment_groupId_createdAt_idx" ON "ClubGroupPayment"("groupId", "createdAt");
CREATE INDEX "ClubGroupPayment_userId_createdAt_idx" ON "ClubGroupPayment"("userId", "createdAt");
ALTER TABLE "ClubGroupPayment" ADD CONSTRAINT "ClubGroupPayment_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "ClubGroup"("id") ON DELETE CASCADE ON UPDATE CASCADE;
