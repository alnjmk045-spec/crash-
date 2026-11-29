-- Casino (points-only), account recovery and verification badge

-- 1. New enum values
ALTER TYPE "GameType" ADD VALUE IF NOT EXISTS 'CASINO_SLOTS';
ALTER TYPE "GameType" ADD VALUE IF NOT EXISTS 'CASINO_ROULETTE';
ALTER TYPE "GameType" ADD VALUE IF NOT EXISTS 'CASINO_DICE';
ALTER TYPE "GameType" ADD VALUE IF NOT EXISTS 'CASINO_CRASH';
ALTER TYPE "GameType" ADD VALUE IF NOT EXISTS 'CASINO_PLINKO';
ALTER TYPE "GameType" ADD VALUE IF NOT EXISTS 'CASINO_BLACKJACK';

ALTER TYPE "PointsReason" ADD VALUE IF NOT EXISTS 'CASINO_BET';
ALTER TYPE "PointsReason" ADD VALUE IF NOT EXISTS 'CASINO_WIN';
ALTER TYPE "PointsReason" ADD VALUE IF NOT EXISTS 'CASINO_REFUND';
ALTER TYPE "PointsReason" ADD VALUE IF NOT EXISTS 'DAILY_BONUS';
ALTER TYPE "PointsReason" ADD VALUE IF NOT EXISTS 'PASSWORD_RESET';

ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'PASSWORD_RESET';
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'CASINO_PLAY';

-- 2. New enums
DO $$ BEGIN
  CREATE TYPE "CasinoGameKind" AS ENUM ('SLOTS', 'ROULETTE', 'DICE', 'CRASH', 'PLINKO', 'BLACKJACK');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "CasinoBetStatus" AS ENUM ('ACTIVE', 'SETTLED', 'CANCELLED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 3. User columns
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "verified" BOOLEAN NOT NULL DEFAULT false;

-- 4. Casino tables
CREATE TABLE IF NOT EXISTS "CasinoBet" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "game" "CasinoGameKind" NOT NULL,
  "betPoints" INTEGER NOT NULL,
  "payoutPoints" INTEGER NOT NULL DEFAULT 0,
  "multiplier" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "status" "CasinoBetStatus" NOT NULL DEFAULT 'SETTLED',
  "outcome" JSONB NOT NULL,
  "state" JSONB,
  "serverSeedHash" TEXT NOT NULL,
  "clientSeed" TEXT NOT NULL,
  "nonce" INTEGER NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "settledAt" TIMESTAMP(3),
  CONSTRAINT "CasinoBet_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "CasinoBet_userId_createdAt_idx" ON "CasinoBet"("userId", "createdAt");
CREATE INDEX IF NOT EXISTS "CasinoBet_game_payoutPoints_idx" ON "CasinoBet"("game", "payoutPoints");
CREATE INDEX IF NOT EXISTS "CasinoBet_status_idx" ON "CasinoBet"("status");

DO $$ BEGIN
  ALTER TABLE "CasinoBet" ADD CONSTRAINT "CasinoBet_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS "CasinoSeed" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "serverSeed" TEXT NOT NULL,
  "serverSeedHash" TEXT NOT NULL,
  "clientSeed" TEXT NOT NULL,
  "nonce" INTEGER NOT NULL DEFAULT 0,
  "previousSeed" TEXT,
  "previousHash" TEXT,
  "rotatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CasinoSeed_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "CasinoSeed_userId_key" ON "CasinoSeed"("userId");

DO $$ BEGIN
  ALTER TABLE "CasinoSeed" ADD CONSTRAINT "CasinoSeed_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 5. Password reset tokens
CREATE TABLE IF NOT EXISTS "PasswordResetToken" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "tokenHash" TEXT NOT NULL,
  "channel" TEXT NOT NULL DEFAULT 'email',
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "usedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "PasswordResetToken_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "PasswordResetToken_tokenHash_key" ON "PasswordResetToken"("tokenHash");
CREATE INDEX IF NOT EXISTS "PasswordResetToken_userId_createdAt_idx" ON "PasswordResetToken"("userId", "createdAt");

DO $$ BEGIN
  ALTER TABLE "PasswordResetToken" ADD CONSTRAINT "PasswordResetToken_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
