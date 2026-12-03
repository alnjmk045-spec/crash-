/**
 * Public leaderboards feature (the /leaderboard page, the public leaderboard
 * APIs, the nav entry and the weekly board on /games). Disabled per the
 * owner's decision (2026-12-03). To bring it back, set
 * NEXT_PUBLIC_LEADERBOARD_ENABLED=1 in the environment and redeploy.
 */
export const LEADERBOARD_ENABLED = process.env.NEXT_PUBLIC_LEADERBOARD_ENABLED === '1';

/**
 * Sports section (the /sports page, the public sports APIs, the nav entries
 * and the /admin/sports page). Disabled per the owner's decision
 * (2026-12-03): no fixtures feed exists, so the section stayed empty. To
 * bring it back, set NEXT_PUBLIC_SPORTS_ENABLED=1 in the environment and
 * redeploy.
 */
export const SPORTS_ENABLED = process.env.NEXT_PUBLIC_SPORTS_ENABLED === '1';

/** True for the /sports page and its subpaths (used by the middleware 404 gate). */
export function isSportsPath(pathname: string): boolean {
  return pathname === '/sports' || pathname.startsWith('/sports/');
}
