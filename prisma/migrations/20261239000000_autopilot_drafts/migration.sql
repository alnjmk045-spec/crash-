DO $$
BEGIN
  CREATE TYPE "AutopilotDraftStatus" AS ENUM ('NEEDS_MEDIA', 'READY', 'PUBLISHED', 'FAILED');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS "AutopilotDraft" (
    "id" TEXT NOT NULL,
    "caption" TEXT NOT NULL,
    "prompt" TEXT NOT NULL,
    "status" "AutopilotDraftStatus" NOT NULL DEFAULT 'NEEDS_MEDIA',
    "provider" TEXT,
    "mediaUrl" TEXT,
    "mimeType" TEXT,
    "error" TEXT,
    "videoId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "publishedAt" TIMESTAMP(3),

    CONSTRAINT "AutopilotDraft_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "AutopilotDraft_status_createdAt_idx" ON "AutopilotDraft"("status", "createdAt");
