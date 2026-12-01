-- FORTRESS V3.0 master spec: new casino games, wallet ledgers, sportsbook,
-- provider layer, login sessions, skill runs.

ALTER TYPE "CasinoGameKind" ADD VALUE IF NOT EXISTS 'AMERICAN_ROULETTE';
ALTER TYPE "CasinoGameKind" ADD VALUE IF NOT EXISTS 'MINES';
ALTER TYPE "CasinoGameKind" ADD VALUE IF NOT EXISTS 'WHEEL';
ALTER TYPE "CasinoGameKind" ADD VALUE IF NOT EXISTS 'KENO';
ALTER TYPE "CasinoGameKind" ADD VALUE IF NOT EXISTS 'BACCARAT';
ALTER TYPE "CasinoGameKind" ADD VALUE IF NOT EXISTS 'SICBO';
ALTER TYPE "CasinoGameKind" ADD VALUE IF NOT EXISTS 'NUMBER_CHALLENGE';
ALTER TYPE "CasinoGameKind" ADD VALUE IF NOT EXISTS 'DICE_ARENA';

CREATE TYPE "WalletKind" AS ENUM ('DEMO', 'REWARD', 'CASH');
CREATE TYPE "SportsEventStatus" AS ENUM ('SCHEDULED', 'LIVE', 'SETTLED', 'CANCELLED');
CREATE TYPE "SportsPick" AS ENUM ('HOME', 'DRAW', 'AWAY');
CREATE TYPE "SportsPredictionStatus" AS ENUM ('PENDING', 'WON', 'LOST', 'VOID');
CREATE TYPE "ProviderStatus" AS ENUM ('ACTIVE', 'DEGRADED', 'DISABLED');

CREATE TABLE "WalletAccount" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "kind" "WalletKind" NOT NULL,
    "balance" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "WalletAccount_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "WalletEntry" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "kind" "WalletKind" NOT NULL,
    "delta" INTEGER NOT NULL,
    "balanceAfter" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "refType" TEXT,
    "refId" TEXT,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "WalletEntry_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "LoginSession" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "userAgent" TEXT,
    "ipHash" TEXT,
    "country" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revokedAt" TIMESTAMP(3),
    CONSTRAINT "LoginSession_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "SportsEvent" (
    "id" TEXT NOT NULL,
    "league" TEXT NOT NULL,
    "leagueAr" TEXT,
    "homeTeam" TEXT NOT NULL,
    "awayTeam" TEXT NOT NULL,
    "startsAt" TIMESTAMP(3) NOT NULL,
    "oddsHome" DOUBLE PRECISION NOT NULL,
    "oddsDraw" DOUBLE PRECISION NOT NULL,
    "oddsAway" DOUBLE PRECISION NOT NULL,
    "status" "SportsEventStatus" NOT NULL DEFAULT 'SCHEDULED',
    "homeScore" INTEGER,
    "awayScore" INTEGER,
    "settledAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "SportsEvent_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "SportsPrediction" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "pick" "SportsPick" NOT NULL,
    "stake" INTEGER NOT NULL,
    "odds" DOUBLE PRECISION NOT NULL,
    "status" "SportsPredictionStatus" NOT NULL DEFAULT 'PENDING',
    "payout" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "settledAt" TIMESTAMP(3),
    CONSTRAINT "SportsPrediction_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Provider" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "adapter" TEXT NOT NULL,
    "status" "ProviderStatus" NOT NULL DEFAULT 'DISABLED',
    "demoOnly" BOOLEAN NOT NULL DEFAULT true,
    "config" JSONB,
    "lastSyncAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Provider_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ProviderGame" (
    "id" TEXT NOT NULL,
    "providerId" TEXT NOT NULL,
    "externalId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "thumbnail" TEXT,
    "demo" BOOLEAN NOT NULL DEFAULT true,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "raw" JSONB,
    "syncedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ProviderGame_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ProviderLog" (
    "id" TEXT NOT NULL,
    "providerId" TEXT NOT NULL,
    "level" TEXT NOT NULL DEFAULT 'info',
    "action" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "meta" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ProviderLog_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "SkillRun" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "game" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "seed" TEXT NOT NULL,
    "solution" JSONB,
    "status" TEXT NOT NULL DEFAULT 'STARTED',
    "score" INTEGER NOT NULL DEFAULT 0,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "submittedAt" TIMESTAMP(3),
    CONSTRAINT "SkillRun_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "WalletAccount_userId_kind_key" ON "WalletAccount"("userId", "kind");
CREATE INDEX "WalletAccount_kind_idx" ON "WalletAccount"("kind");
CREATE INDEX "WalletEntry_accountId_createdAt_idx" ON "WalletEntry"("accountId", "createdAt");
CREATE INDEX "WalletEntry_refType_refId_idx" ON "WalletEntry"("refType", "refId");
CREATE UNIQUE INDEX "LoginSession_tokenHash_key" ON "LoginSession"("tokenHash");
CREATE INDEX "LoginSession_userId_createdAt_idx" ON "LoginSession"("userId", "createdAt");
CREATE INDEX "SportsEvent_status_startsAt_idx" ON "SportsEvent"("status", "startsAt");
CREATE INDEX "SportsPrediction_userId_createdAt_idx" ON "SportsPrediction"("userId", "createdAt");
CREATE INDEX "SportsPrediction_eventId_status_idx" ON "SportsPrediction"("eventId", "status");
CREATE UNIQUE INDEX "Provider_slug_key" ON "Provider"("slug");
CREATE INDEX "Provider_status_idx" ON "Provider"("status");
CREATE UNIQUE INDEX "ProviderGame_providerId_externalId_key" ON "ProviderGame"("providerId", "externalId");
CREATE INDEX "ProviderGame_category_idx" ON "ProviderGame"("category");
CREATE INDEX "ProviderLog_providerId_createdAt_idx" ON "ProviderLog"("providerId", "createdAt");
CREATE UNIQUE INDEX "SkillRun_token_key" ON "SkillRun"("token");
CREATE INDEX "SkillRun_userId_game_startedAt_idx" ON "SkillRun"("userId", "game", "startedAt");

ALTER TABLE "WalletAccount" ADD CONSTRAINT "WalletAccount_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "WalletEntry" ADD CONSTRAINT "WalletEntry_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "WalletAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "LoginSession" ADD CONSTRAINT "LoginSession_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SportsPrediction" ADD CONSTRAINT "SportsPrediction_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SportsPrediction" ADD CONSTRAINT "SportsPrediction_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "SportsEvent"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ProviderGame" ADD CONSTRAINT "ProviderGame_providerId_fkey" FOREIGN KEY ("providerId") REFERENCES "Provider"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ProviderLog" ADD CONSTRAINT "ProviderLog_providerId_fkey" FOREIGN KEY ("providerId") REFERENCES "Provider"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SkillRun" ADD CONSTRAINT "SkillRun_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Audit actions for the new admin surfaces
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'PROVIDER_SYNC';
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'SPORTS_SETTLE';
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'SPORTS_CREATE';
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'WALLET_ADJUST';
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'VIP_UPDATE';

ALTER TYPE "CasinoGameKind" ADD VALUE IF NOT EXISTS 'TEXAS_HOLDEM';

ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'LOGIN_FAILED';
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'USER_BAN';
