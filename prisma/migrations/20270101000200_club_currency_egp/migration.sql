-- The club's own unit is the pound. Every club account and wallet opens in EGP;
-- the play page reads this, and the stake limits, chip buttons and result line
-- all show the same unit.
ALTER TABLE "ClubAccount" ALTER COLUMN "currency" SET DEFAULT 'EGP';
ALTER TABLE "ClubWallet" ALTER COLUMN "currency" SET DEFAULT 'EGP';
