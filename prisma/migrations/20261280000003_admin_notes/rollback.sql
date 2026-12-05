-- Rollback for 20261280000003_admin_notes. Notes are internal commentary;
-- dropping them loses history but breaks nothing.
DROP TABLE IF EXISTS "AdminNote";

-- Postgres cannot drop individual enum values; the two ADMIN_NOTE_* actions are
-- left in place and are inert without the table.
