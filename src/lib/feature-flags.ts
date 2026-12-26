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

/**
 * Partner and agent program (V4.0 partner & agent management spec).
 *
 * The affiliate program already ships and is live: partner accounts, links,
 * click tracking, three-level points commissions, the admin desk and the
 * accrual cron. This flag is its kill switch, so it defaults ON and only an
 * explicit PARTNERS_ENABLED=0 turns it off.
 */
export const PARTNERS_ENABLED = process.env.PARTNERS_ENABLED !== '0';

/**
 * The agent network the V4.0 spec adds on top of the program: hierarchy
 * levels, sub-agent creation, agreements and the partner/agent dashboards.
 * On unless explicitly turned off with PARTNERS_AGENTS_ENABLED=0, matching
 * PARTNERS_ENABLED. Creating a sub-agent only files a pending account: it is
 * never approved by the act of creating it, and the desk still decides.
 */
export const PARTNER_AGENTS_ENABLED = process.env.PARTNERS_AGENTS_ENABLED !== '0';

/**
 * Routes that exist in the code but have nothing behind them yet.
 *
 * An empty page is worse than no page: a member reads it as "this product is
 * unfinished" rather than "this is coming". These stay reachable in code and
 * come back the moment they have content, by setting NEXT_PUBLIC_EMPTY_ROUTES=0
 * (the flag defaults ON, so nothing has to be set for them to stay hidden).
 *
 * Deliberately not in this list: /messages and /studio are real features that
 * are empty only because the platform has few users yet, and hiding them would
 * remove the reason to join. /offers is a real feature he will use.
 */
export const EMPTY_ROUTES_HIDDEN = process.env.NEXT_PUBLIC_EMPTY_ROUTES !== '0';

export const HIDDEN_ROUTES: readonly string[] = [
  '/community',
  '/creators',
  '/coupons',
  '/offers-wall',
  '/watch-ads'
];
/**
 * The per-member pages came off the list once they had something to show: the
 * member's own activity timeline, their saved items, what they watched recently
 * and their own numbers. They are empty only for a member who has done nothing
 * yet, and their empty states say so, which is different from a section with
 * nothing behind it.
 */

/** True for a hidden route and anything under it. */
export function isHiddenPath(pathname: string): boolean {
  const p = pathname.length > 1 && pathname.endsWith('/') ? pathname.replace(/\/+$/, '') : pathname;
  return HIDDEN_ROUTES.some((hidden) => p === hidden || p.startsWith(hidden + '/'));
}

/** Arcade catalogue visibility kill switch. Keep the games and engines intact; default OFF. */
export const ARCADE_GAMES_ENABLED = process.env.NEXT_PUBLIC_ARCADE_GAMES_ENABLED === '1';
