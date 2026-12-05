-- Back the wallet's read-then-write idempotency check with a real constraint.
-- A plain unique index on (refType, refId) is NOT usable: transfer() writes a
-- debit and a credit leg under one (refType, refId), and sports writes the stake
-- and the payout of one prediction under one (refType, refId). So the key gets
-- its own column, which multi-leg writes never share.
-- Additive: one nullable column, a backfill of the existing key-in-refId rows,
-- and a unique index.
-- Rollback:
--   DROP INDEX "WalletEntry_idempotencyKey_key";
--   ALTER TABLE "WalletEntry" DROP COLUMN "idempotencyKey";
ALTER TABLE "WalletEntry" ADD COLUMN "idempotencyKey" TEXT;

-- Rows written before this change kept their key in refId (applyEntry did
-- refId: idempotencyKey ?? refId). Only 'daily-demo' ever did that.
UPDATE "WalletEntry"
SET "idempotencyKey" = "refId"
WHERE "refId" IS NOT NULL
  AND "refType" = 'daily-demo'
  AND "idempotencyKey" IS NULL;

CREATE UNIQUE INDEX "WalletEntry_idempotencyKey_key" ON "WalletEntry"("idempotencyKey");
