-- Offerwall credits live in their own wallet: non-withdrawable, never
-- convertible to cash or to the redeemable points balance.
ALTER TYPE "WalletKind" ADD VALUE IF NOT EXISTS 'OFFER';
