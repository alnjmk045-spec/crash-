-- Rollback for 20261280000000_game_favorites. Removes only the table it created.
-- Run by hand: psql "$DATABASE_URL" -f rollback.sql
-- Then: DELETE FROM "_prisma_migrations" WHERE migration_name = '20261280000000_game_favorites';
DROP TABLE IF EXISTS "GameFavorite";
