-- Club slugs must be ASCII so a pasted link works everywhere. The display name
-- stays Arabic; only the URL changes.
--
-- One club already exists with an Arabic slug: give it the clean name it should
-- have had. Anything else that slipped through gets a stable ASCII fallback.

UPDATE "ClubGroup"
SET "slug" = 'fortress-golden-club'
WHERE "name" = 'نادي فورتريس الذهبي'
  AND "slug" !~ '^[a-z0-9-]+$'
  AND NOT EXISTS (SELECT 1 FROM "ClubGroup" c2 WHERE c2."slug" = 'fortress-golden-club');

UPDATE "ClubGroup"
SET "slug" = 'club-' || substr(md5("id"), 1, 6)
WHERE "slug" !~ '^[a-z0-9-]+$';
