-- Reward economics (Kareem's decision, 2026-12-27).
--
-- Points convert to money here (100 points = 1 EGP), so a reward large enough to
-- be worth farming turns an ordinary action into a cash machine. Two settings
-- were large enough: a poll vote paid 500 points (5 EGP) and an invite paid
-- 1,000 points (10 EGP), and both can be repeated with a handful of accounts.
--
-- The code now clamps a vote to single digits (POLL_REWARD_MAX) and pays invites
-- only after the invited account verifies, capped per inviting account per
-- month (see src/lib/referral.ts). This migration brings the stored value down
-- to the new default so the setting and the code agree; it never raises one.

UPDATE "Setting"
SET "value" = '5'::jsonb, "updatedAt" = CURRENT_TIMESTAMP
WHERE "key" = 'poll.reward'
  AND COALESCE(("value" #>> '{}')::numeric, 0) > 9;
