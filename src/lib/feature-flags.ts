/**
 * Public leaderboards feature (the /leaderboard page, the public leaderboard
 * APIs, the nav entry and the weekly board on /games). Disabled per the
 * owner's decision (2026-12-03). To bring it back, set
 * NEXT_PUBLIC_LEADERBOARD_ENABLED=1 in the environment and redeploy.
 */
export const LEADERBOARD_ENABLED = process.env.NEXT_PUBLIC_LEADERBOARD_ENABLED === '1';
