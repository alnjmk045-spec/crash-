CREATE TABLE IF NOT EXISTS "ShiftAlertClaim" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "boundary" TEXT NOT NULL,
  "day" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ShiftAlertClaim_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "ShiftAlertClaim_userId_boundary_day_key" ON "ShiftAlertClaim"("userId", "boundary", "day");

CREATE TABLE IF NOT EXISTS "TelegramSendLog" (
  "id" TEXT NOT NULL,
  "userId" TEXT,
  "chatId" TEXT NOT NULL,
  "title" TEXT,
  "ok" BOOLEAN NOT NULL,
  "error" TEXT,
  "messageId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "TelegramSendLog_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "TelegramSendLog_createdAt_idx" ON "TelegramSendLog"("createdAt");
CREATE INDEX IF NOT EXISTS "TelegramSendLog_userId_createdAt_idx" ON "TelegramSendLog"("userId", "createdAt");
