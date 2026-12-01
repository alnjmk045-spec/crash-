-- Country + flag support.
--
-- `Profile.country` already existed (self-declared, editable in settings).
-- This migration only adds the connection-side evidence used to detect an
-- account that declared a country different from the one it connects from.

ALTER TABLE "LoginSession" ADD COLUMN IF NOT EXISTS "ipMasked" TEXT;

CREATE INDEX IF NOT EXISTS "LoginSession_country_idx" ON "LoginSession"("country");
CREATE INDEX IF NOT EXISTS "Profile_country_idx" ON "Profile"("country");
