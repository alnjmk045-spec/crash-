-- The daily withdrawal cap sums a member's payouts over a rolling 24h window.
-- Additive index only; no data change.
-- Rollback: DROP INDEX "Payout_userId_requestedAt_idx";
CREATE INDEX "Payout_userId_requestedAt_idx" ON "Payout"("userId", "requestedAt");
