-- V4.1: extra Club game keys, KYC documents, agent payouts, tournaments.

ALTER TYPE "ClubGameKey" ADD VALUE IF NOT EXISTS 'LIMBO';
ALTER TYPE "ClubGameKey" ADD VALUE IF NOT EXISTS 'TOWER';
ALTER TYPE "ClubGameKey" ADD VALUE IF NOT EXISTS 'HILO';
ALTER TYPE "ClubGameKey" ADD VALUE IF NOT EXISTS 'CRAPS';
ALTER TYPE "ClubGameKey" ADD VALUE IF NOT EXISTS 'POKER';
ALTER TYPE "ClubGameKey" ADD VALUE IF NOT EXISTS 'SLOTS';

CREATE TABLE "ClubKycDocument" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "kind" TEXT NOT NULL DEFAULT 'ID',
    "fileName" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "data" TEXT NOT NULL,
    "status" "ClubRequestStatus" NOT NULL DEFAULT 'PENDING',
    "reviewedBy" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ClubKycDocument_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ClubAgentPayoutRequest" (
    "id" TEXT NOT NULL,
    "agentId" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "method" TEXT NOT NULL DEFAULT 'BANK_TRANSFER',
    "destination" TEXT NOT NULL,
    "status" "ClubRequestStatus" NOT NULL DEFAULT 'PENDING',
    "reviewedBy" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "rejectionReason" TEXT,
    "idempotencyKey" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ClubAgentPayoutRequest_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ClubTournament" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "titleAr" TEXT NOT NULL,
    "titleEn" TEXT NOT NULL,
    "kind" TEXT NOT NULL DEFAULT 'FREE',
    "game" "ClubGameKey",
    "entryFee" INTEGER NOT NULL DEFAULT 0,
    "prizePool" INTEGER NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'SCHEDULED',
    "startsAt" TIMESTAMP(3) NOT NULL,
    "endsAt" TIMESTAMP(3) NOT NULL,
    "minRounds" INTEGER NOT NULL DEFAULT 10,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ClubTournament_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ClubTournamentEntry" (
    "id" TEXT NOT NULL,
    "tournamentId" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "rounds" INTEGER NOT NULL DEFAULT 0,
    "turnover" INTEGER NOT NULL DEFAULT 0,
    "net" INTEGER NOT NULL DEFAULT 0,
    "bestMultiplier" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "flagged" BOOLEAN NOT NULL DEFAULT false,
    "flagReason" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ClubTournamentEntry_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ClubAgentPayoutRequest_idempotencyKey_key" ON "ClubAgentPayoutRequest"("idempotencyKey");
CREATE INDEX "ClubAgentPayoutRequest_agentId_createdAt_idx" ON "ClubAgentPayoutRequest"("agentId", "createdAt");
CREATE INDEX "ClubAgentPayoutRequest_status_createdAt_idx" ON "ClubAgentPayoutRequest"("status", "createdAt");

CREATE INDEX "ClubKycDocument_accountId_createdAt_idx" ON "ClubKycDocument"("accountId", "createdAt");
CREATE INDEX "ClubKycDocument_status_createdAt_idx" ON "ClubKycDocument"("status", "createdAt");

CREATE UNIQUE INDEX "ClubTournament_slug_key" ON "ClubTournament"("slug");
CREATE INDEX "ClubTournament_status_startsAt_idx" ON "ClubTournament"("status", "startsAt");

CREATE UNIQUE INDEX "ClubTournamentEntry_tournamentId_accountId_key" ON "ClubTournamentEntry"("tournamentId", "accountId");
CREATE INDEX "ClubTournamentEntry_tournamentId_net_idx" ON "ClubTournamentEntry"("tournamentId", "net");

ALTER TABLE "ClubKycDocument" ADD CONSTRAINT "ClubKycDocument_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "ClubAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ClubAgentPayoutRequest" ADD CONSTRAINT "ClubAgentPayoutRequest_agentId_fkey" FOREIGN KEY ("agentId") REFERENCES "ClubAgent"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ClubTournamentEntry" ADD CONSTRAINT "ClubTournamentEntry_tournamentId_fkey" FOREIGN KEY ("tournamentId") REFERENCES "ClubTournament"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ClubTournamentEntry" ADD CONSTRAINT "ClubTournamentEntry_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "ClubAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;
