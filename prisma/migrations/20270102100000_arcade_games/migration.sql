-- The arcade games. Additive only: no table is touched, no row changes, and the
-- existing game values stay exactly as they are.
ALTER TYPE "CasinoGameKind" ADD VALUE IF NOT EXISTS 'COIN_FLIP';
ALTER TYPE "CasinoGameKind" ADD VALUE IF NOT EXISTS 'ANDAR_BAHAR';
ALTER TYPE "CasinoGameKind" ADD VALUE IF NOT EXISTS 'TEEN_PATTI';
ALTER TYPE "CasinoGameKind" ADD VALUE IF NOT EXISTS 'SCRATCH';
ALTER TYPE "CasinoGameKind" ADD VALUE IF NOT EXISTS 'COLOR_PREDICTION';
ALTER TYPE "CasinoGameKind" ADD VALUE IF NOT EXISTS 'AVIATOR';
