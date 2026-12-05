-- Rollback for prisma/migrations/20261251000000_community_creator_knowledge
--
-- The migration only creates tables and indexes; it never alters or drops
-- anything that existed before it. Dropping these tables therefore removes
-- exactly what the migration added and touches no earlier data.
--
-- Run with: psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f this-file.sql

BEGIN;

DROP TABLE IF EXISTS
  "HelpArticleVote",
  "HelpArticle",
  "PlaylistItem",
  "Playlist",
  "ViewHistory",
  "Favorite",
  "PostLike",
  "PostComment",
  "Post",
  "SpaceMember",
  "CommunitySpace"
CASCADE;

-- Prisma's ledger: forget the migration so a later deploy can re-apply it.
DELETE FROM "_prisma_migrations"
WHERE "migration_name" = '20261251000000_community_creator_knowledge';

COMMIT;
