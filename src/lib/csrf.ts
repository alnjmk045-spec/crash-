/**
 * Cross-site request guard for state-changing API calls.
 *
 * Browsers label every request with Sec-Fetch-Site. A mutating call that a different
 * site triggered ("cross-site") is rejected, except for server-to-server webhooks that
 * authenticate themselves. Same-origin, same-site and requests without the header
 * (native apps, curl, server calls) pass through unchanged.
 */
const MUTATING = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
const WEBHOOK_PREFIXES = ['/api/telegram/webhook', '/api/ads/rewarded/ssv', '/api/cron/'];

export function isBlockedCrossSite(method: string, pathname: string, secFetchSite: string | null): boolean {
  if (!MUTATING.has(method.toUpperCase())) return false;
  if (!pathname.startsWith('/api/')) return false;
  if (WEBHOOK_PREFIXES.some((p) => pathname.startsWith(p))) return false;
  return secFetchSite === 'cross-site';
}
