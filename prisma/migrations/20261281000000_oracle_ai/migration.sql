-- FORTRESS V4.0 — ORACLE AI (directive section 8).
-- Additive only: four new enums, six new tables, their indexes and foreign
-- keys. No existing table, column, index or enum is touched, so this migration
-- is safe to apply on a live database and reversible with rollback.sql.

CREATE TYPE "OracleAudience" AS ENUM ('MEMBER', 'STAFF', 'SUPERVISOR', 'MANAGEMENT');
CREATE TYPE "OracleMessageRole" AS ENUM ('USER', 'ASSISTANT', 'SYSTEM');
CREATE TYPE "OracleAnalysisKind" AS ENUM ('CONVERSATION_SUMMARY', 'REPORT_ANALYSIS', 'PERFORMANCE_ANALYSIS', 'TECHNICAL_ANALYSIS', 'TASK_PLAN', 'COMPLAINT_CLASSIFICATION', 'TRANSLATION');
CREATE TYPE "OracleProposalStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'DONE');

CREATE TABLE "OracleConversation" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "audience" "OracleAudience" NOT NULL DEFAULT 'MEMBER',
    "title" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'OPEN',
    "ticketId" TEXT,
    "handedOffAt" TIMESTAMP(3),
    "messageCount" INTEGER NOT NULL DEFAULT 0,
    "fallbackCount" INTEGER NOT NULL DEFAULT 0,
    "lastModel" TEXT,
    "lastMessageAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OracleConversation_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "OracleMessage" (
    "id" TEXT NOT NULL,
    "conversationId" TEXT NOT NULL,
    "role" "OracleMessageRole" NOT NULL,
    "content" TEXT NOT NULL,
    "model" TEXT,
    "latencyMs" INTEGER,
    "grounded" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OracleMessage_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "OracleKnowledgeEntry" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "titleAr" TEXT NOT NULL,
    "titleEn" TEXT,
    "bodyAr" TEXT NOT NULL,
    "bodyEn" TEXT,
    "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "audiences" "OracleAudience"[] DEFAULT ARRAY['MEMBER','STAFF','SUPERVISOR','MANAGEMENT']::"OracleAudience"[],
    "source" TEXT NOT NULL DEFAULT 'manual',
    "status" TEXT NOT NULL DEFAULT 'PUBLISHED',
    "createdBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OracleKnowledgeEntry_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "OracleAnalysis" (
    "id" TEXT NOT NULL,
    "kind" "OracleAnalysisKind" NOT NULL,
    "subjectType" TEXT NOT NULL,
    "subjectId" TEXT,
    "title" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "model" TEXT,
    "createdBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OracleAnalysis_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "OracleProposal" (
    "id" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "status" "OracleProposalStatus" NOT NULL DEFAULT 'PENDING',
    "proposedBy" TEXT,
    "decidedBy" TEXT,
    "decidedAt" TIMESTAMP(3),
    "decisionNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OracleProposal_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "OracleFeedback" (
    "id" TEXT NOT NULL,
    "conversationId" TEXT NOT NULL,
    "messageId" TEXT,
    "rating" INTEGER NOT NULL,
    "note" TEXT,
    "userId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OracleFeedback_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "OracleKnowledgeEntry_slug_key" ON "OracleKnowledgeEntry"("slug");
CREATE INDEX "OracleConversation_userId_updatedAt_idx" ON "OracleConversation"("userId", "updatedAt");
CREATE INDEX "OracleConversation_status_lastMessageAt_idx" ON "OracleConversation"("status", "lastMessageAt");
CREATE INDEX "OracleMessage_conversationId_createdAt_idx" ON "OracleMessage"("conversationId", "createdAt");
CREATE INDEX "OracleKnowledgeEntry_status_updatedAt_idx" ON "OracleKnowledgeEntry"("status", "updatedAt");
CREATE INDEX "OracleAnalysis_kind_createdAt_idx" ON "OracleAnalysis"("kind", "createdAt");
CREATE INDEX "OracleProposal_status_createdAt_idx" ON "OracleProposal"("status", "createdAt");
CREATE INDEX "OracleFeedback_conversationId_createdAt_idx" ON "OracleFeedback"("conversationId", "createdAt");

ALTER TABLE "OracleMessage" ADD CONSTRAINT "OracleMessage_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "OracleConversation"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "OracleFeedback" ADD CONSTRAINT "OracleFeedback_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "OracleConversation"("id") ON DELETE CASCADE ON UPDATE CASCADE;
