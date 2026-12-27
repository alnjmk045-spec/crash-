/**
 * App variants.
 *
 * The website is one product; the Google Play build is a narrower one. The Play
 * build loads this site inside its WebView and identifies itself with
 * `FortressPlay/1.0` in the user agent, so every request it makes (documents,
 * RSC payloads, API calls, notification and deep-link targets) is recognisable
 * on the server.
 *
 * Why the Play build is narrower, from Google's own policy pages:
 *  - Google Play's billing system is required for in-app sales of digital
 *    goods, and points sold for money are such a sale, so buying points must
 *    not exist in the build at all.
 *  - Inside an app, a developer may not lead users to a payment method other
 *    than Play billing, which rules out links to top-up and redemption pages.
 *  - Casino and club are gambling surfaces; they are not part of this build.
 *
 * The blocking is server-side on purpose: hiding a link in the UI is not a
 * route. Everything below is enforced in middleware before a page or an API
 * route runs, so a deep link, a typed URL, a bookmark or a crafted fetch all
 * get the same answer.
 */
export type AppVariant = 'web' | 'play';

/** The token the Play build appends to its WebView user agent. */
export const PLAY_VARIANT_UA_TOKEN = 'FortressPlay/';

/**
 * Deploy-wide override, for a second Vercel project that serves only the Play
 * build. Unset on the main site, so the live site keeps its own behaviour.
 */
export function deploymentVariant(): AppVariant {
  const v = (process.env.FORTRESS_APP_VARIANT || process.env.NEXT_PUBLIC_APP_VARIANT || '').trim().toLowerCase();
  return v === 'play' ? 'play' : 'web';
}

export function variantFromUserAgent(ua: string | null | undefined): AppVariant {
  if (typeof ua !== 'string') return 'web';
  return ua.toLowerCase().includes(PLAY_VARIANT_UA_TOKEN.toLowerCase()) ? 'play' : 'web';
}

export function resolveVariant(
  headers: { get(name: string): string | null } | null | undefined
): AppVariant {
  if (deploymentVariant() === 'play') return 'play';
  return variantFromUserAgent(headers ? headers.get('user-agent') : null);
}

/**
 * Paths that exist on the website but must not exist in the Play build.
 * Matched per path segment, so '/club' blocks '/club' and '/club/x' but leaves
 * '/clubs' (the paid-clubs feature, which runs on points) alone.
 */
export const PLAY_BLOCKED_PATHS: readonly string[] = [
  // Gambling surfaces.
  '/casino',
  '/club',
  '/api/casino',
  '/api/club',
  // The v5 surface keeps its own game family: the same boards under a new
  // frame, plus a lobby that lists them. The store build loads this same
  // domain, so the whole family is closed, not just the two board paths: the
  // lobby, the play frame and every board under it. Owner decision, 27 Dec.
  '/v5',
  // The wheel is chance-based. The store build ships without it, on or off.
  '/wheel',
  '/api/wheel',
  // Money in: buying points, paid plans and paid digital products with cash.
  '/topup',
  '/api/topups',
  '/premium',
  '/api/membership',
  '/api/store/orders',
  '/promotions',
  '/api/promotions',
  '/boost',
  '/api/boosts',
  '/advertise',
  '/api/advertise',
  '/contest',
  '/api/contest',
  '/api/competitions',
  '/affiliate',
  '/api/affiliate',
  '/partner',
  '/api/partner',
  // Money out: converting points into earnings and asking for a payout.
  '/withdraw',
  '/api/points/redeem',
  '/api/earnings',
  // The app itself: a Play build does not sideload or self-update.
  '/download',
  '/downloads',
  '/api/app/version',
  '/api/admin/app-update',
  // External offerwalls: cash-adjacent, and closed pending a network today.
  '/offers-wall',
  '/api/offerwall'
];

export function normalizeVariantPath(pathname: string): string {
  const raw = pathname || '/';
  const noQuery = raw.split('?')[0].split('#')[0] || '/';
  const lower = noQuery.toLowerCase();
  if (lower.length > 1 && lower.endsWith('/')) return lower.replace(/\/+$/, '') || '/';
  return lower;
}

export function isPlayBlockedPath(pathname: string): boolean {
  const p = normalizeVariantPath(pathname);
  return PLAY_BLOCKED_PATHS.some((blocked) => p === blocked || p.startsWith(blocked + '/'));
}

/** Blocked paths under /api get a JSON answer instead of a page. */
export function isApiPath(pathname: string): boolean {
  return normalizeVariantPath(pathname).startsWith('/api/');
}

/** Copy the Play build uses where the website talks about cashing points out. */
export const PLAY_POINTS_NOTE_AR =
  'النقاط في هذا الإصدار مكافآت ترفيهية بلا قيمة نقدية. مفيش شراء نقاط بفلوس، ومفيش تحويل نقاط إلى جنيه أو سحب.';
export const PLAY_POINTS_NOTE_EN =
  'Points in this version are entertainment rewards with no cash value. There is no way to buy points with money, convert points to EGP, or withdraw.';
