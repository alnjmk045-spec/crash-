-- A retried bet request must not settle twice. Additive: one nullable column plus
-- a unique index.
-- Rollback: DROP INDEX "CasinoBet_idempotencyKey_key"; ALTER TABLE "CasinoBet" DROP COLUMN "idempotencyKey";
ALTER TABLE "CasinoBet" ADD COLUMN "idempotencyKey" TEXT;
CREATE UNIQUE INDEX "CasinoBet_idempotencyKey_key" ON "CasinoBet"("idempotencyKey");
