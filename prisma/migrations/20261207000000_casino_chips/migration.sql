CREATE TYPE "CasinoLedgerReason" AS ENUM ('BET', 'WIN', 'REFUND', 'DAILY_BONUS', 'START_GRANT', 'REFILL');

ALTER TABLE "User" ADD COLUMN "casinoBalance" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "User" ADD CONSTRAINT "User_casinoBalance_nonneg" CHECK ("casinoBalance" >= 0);

CREATE TABLE "CasinoLedger" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "reason" "CasinoLedgerReason" NOT NULL,
    "refId" TEXT,
    "note" TEXT,
    "balanceAfter" INTEGER NOT NULL,
    "idempotencyKey" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CasinoLedger_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "CasinoLedger_idempotencyKey_key" ON "CasinoLedger"("idempotencyKey");
CREATE INDEX "CasinoLedger_userId_createdAt_idx" ON "CasinoLedger"("userId", "createdAt");
CREATE INDEX "CasinoLedger_userId_reason_createdAt_idx" ON "CasinoLedger"("userId", "reason", "createdAt");

ALTER TABLE "CasinoLedger" ADD CONSTRAINT "CasinoLedger_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
