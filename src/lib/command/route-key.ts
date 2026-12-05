/**
 * Turns a request path into a stable bucket key.
 *
 * The metric table must stay small: a raw path with an id in it would create a
 * new bucket per user per hour. Id-shaped segments are replaced with `:id`, so
 * `/api/admin/users/cuid123/payouts` and `/api/admin/users/cuid456/payouts`
 * land in the same bucket.
 */

const ID_SEGMENT = /^(?:\d+|c[a-z0-9]{20,}|[0-9a-f]{16,}|[0-9a-f-]{32,})$/i;

export function normalizeRoute(pathname: string): string {
  const clean = (pathname || '/').split('?')[0].split('#')[0];
  const parts = clean.split('/').filter(Boolean);
  if (parts.length === 0) return '/';
  const out = parts.map((seg) => (ID_SEGMENT.test(seg) ? ':id' : seg));
  return '/' + out.join('/');
}
