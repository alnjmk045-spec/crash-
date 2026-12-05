-- Executable rollback for 20261280000000_oracle_ai.
--
-- Drops only what the forward migration created, in reverse dependency order.
-- It removes the assistant's stored conversations, knowledge entries, analyses,
-- proposals and feedback. It touches nothing else in the database: no member,
-- no balance, no ticket, no audit row.
--
-- Run with: psql "$DATABASE_URL" -f rollback.sql

BEGIN;

DROP TABLE IF EXISTS "OracleFeedback";
DROP TABLE IF EXISTS "OracleProposal";
DROP TABLE IF EXISTS "OracleAnalysis";
DROP TABLE IF EXISTS "OracleKnowledgeEntry";
DROP TABLE IF EXISTS "OracleMessage";
DROP TABLE IF EXISTS "OracleConversation";

DROP TYPE IF EXISTS "OracleProposalStatus";
DROP TYPE IF EXISTS "OracleAnalysisKind";
DROP TYPE IF EXISTS "OracleMessageRole";
DROP TYPE IF EXISTS "OracleAudience";

-- Clear the migration bookkeeping so `prisma migrate deploy` can re-apply it.
DELETE FROM "_prisma_migrations" WHERE migration_name = '20261280000000_oracle_ai';

COMMIT;
