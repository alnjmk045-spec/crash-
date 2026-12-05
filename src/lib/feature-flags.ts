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

/**
 * V4 community surface (community, creators, help centre, achievements, my
 * activity, personal analytics, favourites, recently viewed).
 *
 * The rail entries already exist in Shell.tsx but stay hidden until those
 * routes ship: a nav link to a 404 is worse than no link. Flip this on (or set
 * NEXT_PUBLIC_COMMUNITY_NAV=1) in the same release that lands the pages.
 */
export const COMMUNITY_NAV_ENABLED = process.env.NEXT_PUBLIC_COMMUNITY_NAV === '1';
