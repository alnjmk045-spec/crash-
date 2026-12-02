ALTER TABLE "SupportTicket" ADD COLUMN IF NOT EXISTS "assigneeId" TEXT;
ALTER TABLE "SupportTicket" ADD COLUMN IF NOT EXISTS "rating" INTEGER;
ALTER TABLE "SupportTicket" ADD COLUMN IF NOT EXISTS "ratingNote" TEXT;
ALTER TABLE "SupportTicket" ADD COLUMN IF NOT EXISTS "ratedAt" TIMESTAMP(3);
CREATE INDEX IF NOT EXISTS "SupportTicket_assigneeId_idx" ON "SupportTicket"("assigneeId");
