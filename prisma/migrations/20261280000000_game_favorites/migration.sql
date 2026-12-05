-- FORTRESS V4.0 — games library: member favourites.
-- Additive only: one new table, no change to any existing table, column or enum.
-- Rollback: see rollback.sql in this folder (DROP TABLE "GameFavorite").

CREATE TABLE "GameFavorite" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "gameSlug" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GameFavorite_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "GameFavorite_userId_gameSlug_key" ON "GameFavorite"("userId", "gameSlug");
CREATE INDEX "GameFavorite_userId_createdAt_idx" ON "GameFavorite"("userId", "createdAt");
