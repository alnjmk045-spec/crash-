DO $$
BEGIN
  CREATE TYPE "OfferwallStatus" AS ENUM ('CREDITED', 'REVERSED');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS "OfferwallConversion" (
    "id" TEXT NOT NULL,
    "network" TEXT NOT NULL,
    "transactionId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "units" INTEGER NOT NULL DEFAULT 0,
    "credits" INTEGER NOT NULL,
    "status" "OfferwallStatus" NOT NULL DEFAULT 'CREDITED',
    "note" TEXT,
    "raw" JSONB,
    "ipHash" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reversedAt" TIMESTAMP(3),

    CONSTRAINT "OfferwallConversion_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "OfferwallConversion_network_transactionId_key"
  ON "OfferwallConversion"("network", "transactionId");
CREATE INDEX IF NOT EXISTS "OfferwallConversion_userId_createdAt_idx"
  ON "OfferwallConversion"("userId", "createdAt");
CREATE INDEX IF NOT EXISTS "OfferwallConversion_status_createdAt_idx"
  ON "OfferwallConversion"("status", "createdAt");

DO $$
BEGIN
  ALTER TABLE "OfferwallConversion"
    ADD CONSTRAINT "OfferwallConversion_userId_fkey" FOREIGN KEY ("userId")
    REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
