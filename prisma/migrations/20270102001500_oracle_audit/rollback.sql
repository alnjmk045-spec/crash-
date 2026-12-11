-- Executable rollback for 20270102001500_oracle_audit.
--
-- Postgres cannot remove one value from an enum, so this rebuilds the type
-- without 'ORACLE_PROPOSAL_CREATE'. It refuses to run while any audit row uses
-- the value: rewriting real audit history is worse than leaving the value in
-- place, and the extra value is harmless if it stays.
--
-- Run with: psql "$DATABASE_URL" -f rollback.sql

BEGIN;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM "AuditLog" WHERE "action" = 'ORACLE_PROPOSAL_CREATE') THEN
    RAISE EXCEPTION 'rollback refused: audit rows already use ORACLE_PROPOSAL_CREATE';
  END IF;
END $$;

ALTER TYPE "AuditAction" RENAME TO "AuditAction_prev";
CREATE TYPE "AuditAction" AS ENUM (
  'TOTP_ENABLED',
  'TOTP_DISABLED',
  'LOGIN',
  'LOGOUT',
  'REGISTER',
  'USER_UPDATE',
  'USER_SUSPEND',
  'VIDEO_MODERATE',
  'CAMPAIGN_REVIEW',
  'POINTS_ADJUST',
  'BALANCE_CREDIT',
  'BALANCE_REQUEST',
  'BALANCE_APPROVE',
  'BALANCE_REJECT',
  'TICKET_TRANSFER',
  'EARNINGS_UPDATE',
  'PAYOUT_REVIEW',
  'STAFF_UPDATE',
  'SETTINGS_UPDATE',
  'REPORT_RESOLVE',
  'SUPPORT_REPLY',
  'BROADCAST_SEND',
  'PASSWORD_RESET',
  'CASINO_PLAY',
  'USER_VERIFY',
  'USER_UNVERIFY',
  'VERIFICATION_APPROVE',
  'VERIFICATION_REJECT',
  'AUTOPILOT_CREATE',
  'AUTOPILOT_UPDATE',
  'AUTOPILOT_DELETE',
  'AUTOPILOT_RUN',
  'AUTOPILOT_CHANNEL_SET',
  'PROVIDER_SYNC',
  'LOGIN_FAILED',
  'USER_BAN',
  'SPORTS_SETTLE',
  'SPORTS_CREATE',
  'WALLET_ADJUST',
  'VIP_UPDATE',
  'CHIPS_GRANT',
  'SCHEDULED_REPORT_CREATE',
  'SCHEDULED_REPORT_UPDATE',
  'SCHEDULED_REPORT_DELETE',
  'SCHEDULED_REPORT_RUN',
  'ADMIN_NOTE_CREATE',
  'ADMIN_NOTE_DELETE',
  'ROOT_OWNER_CLAIMED',
  'PARTNER_REVIEW',
  'PARTNER_KEY_CREATE',
  'PARTNER_KEY_REVOKE',
  'PARTNER_WEBHOOK_CREATE',
  'PARTNER_WEBHOOK_DELETE',
  'COMMISSION_APPROVE',
  'COMMISSION_REVERSE',
  'TOPUP_REQUEST',
  'TOPUP_CONFIRM',
  'TOPUP_REJECT',
  'TOPUP_CANCEL',
  'EXTERNAL_ORDER_PLACE',
  'EXTERNAL_ORDER_FULFIL',
  'EXTERNAL_ORDER_FAIL'
);
ALTER TABLE "AuditLog"
  ALTER COLUMN "action" TYPE "AuditAction" USING ("action"::text::"AuditAction");
DROP TYPE "AuditAction_prev";

-- Clear the bookkeeping so `prisma migrate deploy` can re-apply the forward file.
DELETE FROM "_prisma_migrations" WHERE migration_name = '20270102001500_oracle_audit';

COMMIT;
