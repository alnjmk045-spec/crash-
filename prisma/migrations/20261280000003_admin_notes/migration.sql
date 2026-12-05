-- Internal admin notes attached to any admin-visible object. Free text, one
-- author per note, never shown to the member it is about.
CREATE TABLE "AdminNote" (
  "id" TEXT NOT NULL,
  "targetType" TEXT NOT NULL,
  "targetId" TEXT NOT NULL,
  "authorId" TEXT NOT NULL,
  "body" TEXT NOT NULL,
  "pinned" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "AdminNote_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "AdminNote_targetType_targetId_createdAt_idx" ON "AdminNote"("targetType", "targetId", "createdAt");

ALTER TABLE "AdminNote"
  ADD CONSTRAINT "AdminNote_authorId_fkey"
  FOREIGN KEY ("authorId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Audit actions for notes.
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'ADMIN_NOTE_CREATE';
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'ADMIN_NOTE_DELETE';
