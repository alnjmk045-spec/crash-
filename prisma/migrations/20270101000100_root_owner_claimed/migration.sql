-- One-shot owner bootstrap records its own audit action.
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'ROOT_OWNER_CLAIMED';
