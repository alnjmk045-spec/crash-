-- Poll votes pay a small points reward (Kareem's decision, 2026-12-04).
-- 500 points = 5 EGP per vote, one grant per member per poll, paid at face
-- value (the earn multiplier never applies to it). Root can change the amount
-- through the `poll.reward` setting; 0 turns the reward off.
ALTER TYPE "PointsReason" ADD VALUE IF NOT EXISTS 'POLL_REWARD';

INSERT INTO "Setting" ("key", "value", "updatedAt")
VALUES ('poll.reward', '500'::jsonb, CURRENT_TIMESTAMP)
ON CONFLICT ("key") DO NOTHING;
