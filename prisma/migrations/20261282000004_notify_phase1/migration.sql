-- Phase 1 of notifications: the quiet-window queue and the watcher cursor.
CREATE TABLE IF NOT EXISTS "PendingPush" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "body" TEXT,
  "url" TEXT,
  "tag" TEXT,
  "notBefore" TIMESTAMP(3) NOT NULL,
  "sentAt" TIMESTAMP(3),
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "PendingPush_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "PendingPush_sentAt_notBefore_idx" ON "PendingPush"("sentAt", "notBefore");

CREATE TABLE IF NOT EXISTS "NotifyWatchCursor" (
  "source" TEXT NOT NULL,
  "lastTs" TIMESTAMP(3) NOT NULL,
  "lastId" TEXT NOT NULL,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "NotifyWatchCursor_pkey" PRIMARY KEY ("source")
);
