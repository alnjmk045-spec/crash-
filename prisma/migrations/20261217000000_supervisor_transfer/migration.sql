ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'BALANCE_REQUEST';
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'BALANCE_APPROVE';
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'BALANCE_REJECT';
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'TICKET_TRANSFER';

ALTER TABLE "SupportTicket" ADD COLUMN "department" TEXT;
CREATE INDEX "SupportTicket_department_idx" ON "SupportTicket"("department");

CREATE TABLE "TicketTransfer" (
    "id" TEXT NOT NULL,
    "ticketId" TEXT NOT NULL,
    "fromDepartment" TEXT,
    "toDepartment" TEXT NOT NULL,
    "note" TEXT NOT NULL,
    "byId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "TicketTransfer_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "TicketTransfer_ticketId_createdAt_idx" ON "TicketTransfer"("ticketId", "createdAt");
ALTER TABLE "TicketTransfer" ADD CONSTRAINT "TicketTransfer_ticketId_fkey" FOREIGN KEY ("ticketId") REFERENCES "SupportTicket"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "BalanceRequest" (
    "id" TEXT NOT NULL,
    "requesterId" TEXT NOT NULL,
    "targetUserId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "note" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "reviewerId" TEXT,
    "reviewNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "decidedAt" TIMESTAMP(3),
    "appliedAt" TIMESTAMP(3),
    CONSTRAINT "BalanceRequest_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "BalanceRequest_status_createdAt_idx" ON "BalanceRequest"("status", "createdAt");
CREATE INDEX "BalanceRequest_requesterId_createdAt_idx" ON "BalanceRequest"("requesterId", "createdAt");
