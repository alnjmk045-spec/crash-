-- FORTRESS V4.0 — CLUB CASINO (isolated module)
-- Creates only Club* tables. Does not alter any existing wallet, points,
-- casino-chip, earnings or payment table.

CREATE TYPE "ClubAccountStatus" AS ENUM ('ACTIVE', 'SUSPENDED', 'CLOSED');
CREATE TYPE "ClubKycStatus" AS ENUM ('NONE', 'PENDING', 'VERIFIED', 'REJECTED');
CREATE TYPE "ClubTxType" AS ENUM ('DEPOSIT', 'WITHDRAWAL', 'BET', 'WIN', 'BONUS', 'ADJUSTMENT', 'COMMISSION', 'REVERSAL');
CREATE TYPE "ClubTxStatus" AS ENUM ('PENDING', 'COMPLETED', 'REVERSED');
CREATE TYPE "ClubRequestStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'CANCELLED');
CREATE TYPE "ClubAgentStatus" AS ENUM ('ACTIVE', 'SUSPENDED');
CREATE TYPE "ClubRoundStatus" AS ENUM ('PENDING', 'SETTLED', 'VOID');
CREATE TYPE "ClubGameKey" AS ENUM ('ROULETTE', 'BLACKJACK', 'BACCARAT', 'CRASH', 'DICE', 'MINES', 'PLINKO', 'WHEEL', 'DRAGON_TIGER', 'SIC_BO');

CREATE TABLE "ClubAccount" (
    "id" TEXT NOT NULL,
    "username" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "displayName" TEXT,
    "phone" TEXT,
    "country" TEXT NOT NULL DEFAULT 'ZZ',
    "currency" TEXT NOT NULL DEFAULT 'USD',
    "status" "ClubAccountStatus" NOT NULL DEFAULT 'ACTIVE',
    "kycStatus" "ClubKycStatus" NOT NULL DEFAULT 'NONE',
    "dateOfBirth" TIMESTAMP(3),
    "ageVerified" BOOLEAN NOT NULL DEFAULT false,
    "agentId" TEXT,
    "dailyDepositLimit" INTEGER,
    "dailyLossLimit" INTEGER,
    "sessionLimitMin" INTEGER,
    "selfExcludedUntil" TIMESTAMP(3),
    "lastLoginAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ClubAccount_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ClubSession" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "ipMasked" TEXT,
    "userAgent" TEXT,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "revokedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ClubSession_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ClubWallet" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'USD',
    "balance" INTEGER NOT NULL DEFAULT 0,
    "locked" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ClubWallet_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ClubTransaction" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "type" "ClubTxType" NOT NULL,
    "status" "ClubTxStatus" NOT NULL DEFAULT 'COMPLETED',
    "amount" INTEGER NOT NULL,
    "balanceAfter" INTEGER NOT NULL,
    "refType" TEXT,
    "refId" TEXT,
    "idempotencyKey" TEXT,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ClubTransaction_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ClubDepositRequest" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "method" TEXT NOT NULL DEFAULT 'AGENT_CASH',
    "reference" TEXT,
    "proofUrl" TEXT,
    "agentId" TEXT,
    "status" "ClubRequestStatus" NOT NULL DEFAULT 'PENDING',
    "reviewedBy" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "rejectionReason" TEXT,
    "creditedTxId" TEXT,
    "idempotencyKey" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ClubDepositRequest_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ClubWithdrawalRequest" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "method" TEXT NOT NULL DEFAULT 'BANK_TRANSFER',
    "destination" TEXT NOT NULL,
    "status" "ClubRequestStatus" NOT NULL DEFAULT 'PENDING',
    "reviewedBy" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "rejectionReason" TEXT,
    "txId" TEXT,
    "idempotencyKey" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ClubWithdrawalRequest_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ClubAgent" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT,
    "phone" TEXT,
    "status" "ClubAgentStatus" NOT NULL DEFAULT 'ACTIVE',
    "commissionBps" INTEGER NOT NULL DEFAULT 0,
    "balance" INTEGER NOT NULL DEFAULT 0,
    "note" TEXT,
    "passwordHash" TEXT,
    "lastLoginAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ClubAgent_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ClubAgentCommission" (
    "id" TEXT NOT NULL,
    "agentId" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "depositId" TEXT,
    "amount" INTEGER NOT NULL,
    "bps" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ClubAgentCommission_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ClubGameRound" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "game" "ClubGameKey" NOT NULL,
    "stake" INTEGER NOT NULL,
    "payout" INTEGER NOT NULL DEFAULT 0,
    "multiplier" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "outcome" JSONB NOT NULL,
    "serverSeedHash" TEXT NOT NULL,
    "clientSeed" TEXT NOT NULL,
    "nonce" INTEGER NOT NULL,
    "status" "ClubRoundStatus" NOT NULL DEFAULT 'SETTLED',
    "idempotencyKey" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "settledAt" TIMESTAMP(3),
    CONSTRAINT "ClubGameRound_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ClubSeed" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "serverSeed" TEXT NOT NULL,
    "serverSeedHash" TEXT NOT NULL,
    "clientSeed" TEXT NOT NULL,
    "nonce" INTEGER NOT NULL DEFAULT 0,
    "previousSeed" TEXT,
    "previousHash" TEXT,
    "rotatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ClubSeed_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ClubAuditLog" (
    "id" TEXT NOT NULL,
    "actorType" TEXT NOT NULL,
    "actorId" TEXT,
    "action" TEXT NOT NULL,
    "targetType" TEXT,
    "targetId" TEXT,
    "meta" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ClubAuditLog_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ClubGameSetting" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "game" "ClubGameKey" NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "demoEnabled" BOOLEAN NOT NULL DEFAULT true,
    "minBet" INTEGER NOT NULL DEFAULT 100,
    "maxBet" INTEGER NOT NULL DEFAULT 100000,
    "maxPayout" INTEGER NOT NULL DEFAULT 5000000,
    "rtpLabel" TEXT NOT NULL DEFAULT '97%',
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ClubGameSetting_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ClubAccount_username_key" ON "ClubAccount"("username");
CREATE UNIQUE INDEX "ClubAccount_email_key" ON "ClubAccount"("email");
CREATE INDEX "ClubAccount_agentId_idx" ON "ClubAccount"("agentId");
CREATE INDEX "ClubAccount_status_idx" ON "ClubAccount"("status");
CREATE INDEX "ClubAccount_createdAt_idx" ON "ClubAccount"("createdAt");

CREATE UNIQUE INDEX "ClubSession_tokenHash_key" ON "ClubSession"("tokenHash");
CREATE INDEX "ClubSession_accountId_createdAt_idx" ON "ClubSession"("accountId", "createdAt");
CREATE INDEX "ClubSession_expiresAt_idx" ON "ClubSession"("expiresAt");

CREATE UNIQUE INDEX "ClubWallet_accountId_key" ON "ClubWallet"("accountId");

CREATE UNIQUE INDEX "ClubTransaction_idempotencyKey_key" ON "ClubTransaction"("idempotencyKey");
CREATE INDEX "ClubTransaction_accountId_createdAt_idx" ON "ClubTransaction"("accountId", "createdAt");
CREATE INDEX "ClubTransaction_type_createdAt_idx" ON "ClubTransaction"("type", "createdAt");
CREATE INDEX "ClubTransaction_refType_refId_idx" ON "ClubTransaction"("refType", "refId");

CREATE UNIQUE INDEX "ClubDepositRequest_idempotencyKey_key" ON "ClubDepositRequest"("idempotencyKey");
CREATE INDEX "ClubDepositRequest_accountId_createdAt_idx" ON "ClubDepositRequest"("accountId", "createdAt");
CREATE INDEX "ClubDepositRequest_status_createdAt_idx" ON "ClubDepositRequest"("status", "createdAt");
CREATE INDEX "ClubDepositRequest_agentId_idx" ON "ClubDepositRequest"("agentId");

CREATE UNIQUE INDEX "ClubWithdrawalRequest_idempotencyKey_key" ON "ClubWithdrawalRequest"("idempotencyKey");
CREATE INDEX "ClubWithdrawalRequest_accountId_createdAt_idx" ON "ClubWithdrawalRequest"("accountId", "createdAt");
CREATE INDEX "ClubWithdrawalRequest_status_createdAt_idx" ON "ClubWithdrawalRequest"("status", "createdAt");

CREATE UNIQUE INDEX "ClubAgent_code_key" ON "ClubAgent"("code");
CREATE INDEX "ClubAgent_status_idx" ON "ClubAgent"("status");

CREATE INDEX "ClubAgentCommission_agentId_createdAt_idx" ON "ClubAgentCommission"("agentId", "createdAt");
CREATE INDEX "ClubAgentCommission_accountId_idx" ON "ClubAgentCommission"("accountId");

CREATE UNIQUE INDEX "ClubGameRound_idempotencyKey_key" ON "ClubGameRound"("idempotencyKey");
CREATE INDEX "ClubGameRound_accountId_createdAt_idx" ON "ClubGameRound"("accountId", "createdAt");
CREATE INDEX "ClubGameRound_game_createdAt_idx" ON "ClubGameRound"("game", "createdAt");

CREATE UNIQUE INDEX "ClubSeed_accountId_key" ON "ClubSeed"("accountId");

CREATE INDEX "ClubAuditLog_createdAt_idx" ON "ClubAuditLog"("createdAt");
CREATE INDEX "ClubAuditLog_action_createdAt_idx" ON "ClubAuditLog"("action", "createdAt");
CREATE INDEX "ClubAuditLog_actorType_actorId_idx" ON "ClubAuditLog"("actorType", "actorId");

CREATE UNIQUE INDEX "ClubGameSetting_slug_key" ON "ClubGameSetting"("slug");

ALTER TABLE "ClubAccount" ADD CONSTRAINT "ClubAccount_agentId_fkey" FOREIGN KEY ("agentId") REFERENCES "ClubAgent"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ClubSession" ADD CONSTRAINT "ClubSession_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "ClubAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ClubWallet" ADD CONSTRAINT "ClubWallet_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "ClubAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ClubTransaction" ADD CONSTRAINT "ClubTransaction_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "ClubAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ClubDepositRequest" ADD CONSTRAINT "ClubDepositRequest_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "ClubAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ClubWithdrawalRequest" ADD CONSTRAINT "ClubWithdrawalRequest_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "ClubAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ClubAgentCommission" ADD CONSTRAINT "ClubAgentCommission_agentId_fkey" FOREIGN KEY ("agentId") REFERENCES "ClubAgent"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ClubAgentCommission" ADD CONSTRAINT "ClubAgentCommission_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "ClubAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ClubGameRound" ADD CONSTRAINT "ClubGameRound_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "ClubAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ClubSeed" ADD CONSTRAINT "ClubSeed_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "ClubAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- CreateTable
CREATE TABLE "ClubAgentSession" (
    "id" TEXT NOT NULL,
    "agentId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "ipMasked" TEXT,
    "userAgent" TEXT,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "revokedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ClubAgentSession_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ClubAgentSession_tokenHash_key" ON "ClubAgentSession"("tokenHash");

-- CreateIndex
CREATE INDEX "ClubAgentSession_agentId_createdAt_idx" ON "ClubAgentSession"("agentId", "createdAt");

-- AddForeignKey
ALTER TABLE "ClubAgentSession" ADD CONSTRAINT "ClubAgentSession_agentId_fkey" FOREIGN KEY ("agentId") REFERENCES "ClubAgent"("id") ON DELETE CASCADE ON UPDATE CASCADE;
