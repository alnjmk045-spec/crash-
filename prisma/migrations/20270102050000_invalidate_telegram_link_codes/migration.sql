-- Telegram link codes issued before the generator changed came from a stream an
-- attacker could model. A code that has not been used yet is still a live
-- credential, so every outstanding one is cleared here rather than left to run
-- out its fifteen minutes. A member who needs one asks for a new code, which the
-- bot's /link screen and the link API issue on demand.
UPDATE "User"
SET "telegramLinkCode" = NULL,
    "telegramLinkExpires" = NULL
WHERE "telegramLinkCode" IS NOT NULL;
