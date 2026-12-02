CREATE TABLE "StaffRating" (
    "id" TEXT NOT NULL,
    "ticketId" TEXT NOT NULL,
    "staffId" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "rating" INTEGER NOT NULL,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "StaffRating_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "StaffRating_ticketId_staffId_key" ON "StaffRating"("ticketId", "staffId");
CREATE INDEX "StaffRating_staffId_createdAt_idx" ON "StaffRating"("staffId", "createdAt");
CREATE INDEX "StaffRating_createdAt_idx" ON "StaffRating"("createdAt");
