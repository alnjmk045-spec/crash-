-- Registration flow state in the Telegram bot. Holds a bcrypt hash of the first password entry, never the password itself.
CREATE TABLE IF NOT EXISTS "RegSession" (
  "telegramId" TEXT NOT NULL,
  "step" TEXT NOT NULL,
  "data" JSONB NOT NULL DEFAULT '{}',
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "RegSession_pkey" PRIMARY KEY ("telegramId")
);
