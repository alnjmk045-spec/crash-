-- FORTRESS V4.0 section 8 - a real audit action for ORACLE proposals.
--
-- Additive only: one enum value on AuditAction. No table, column, index or
-- constraint is touched, so this is safe to apply on a live database.
--
-- The audit row itself is written by the application, in the same transaction
-- that creates the proposal, so a proposal can never exist without its row.
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'ORACLE_PROPOSAL_CREATE';
