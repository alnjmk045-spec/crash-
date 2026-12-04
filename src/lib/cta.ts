/**
 * Post buttons.
 *
 * An image post can carry one button, and that button always stays inside the
 * app: it must be one of the sections listed here, never an external URL and
 * never a route that does not exist. Every entry below is either a real page in
 * src/app or a file that ships in public/ — a test checks both.
 */
export const CTA_LABEL_MAX = 30;

/** The only destinations a post button may use. */
export const ALLOWED_CTA_ROUTES = [
  '/download',
  '/earn',
  '/games',
  '/casino',
  '/shorts',
  '/contest',
  '/polls',
  '/rewards',
  '/tasks',
  '/store',
  '/vip',
  '/leaderboard',
  '/invite',
  '/wallet',
  '/offers',
  '/downloads/fortress-v3.apk'
] as const;

export function isInternalRoute(href: string): boolean {
  const value = href.trim();
  if (value.length < 2 || value.length > 200) return false;
  if (!value.startsWith('/') || value.startsWith('//')) return false;
  if (value.includes('://') || value.includes('\\')) return false;
  if (/[\s<>"']/.test(value)) return false;
  // A query or hash may follow, but the path itself has to be one we ship.
  const [path] = value.split(/[?#]/);
  return (ALLOWED_CTA_ROUTES as readonly string[]).includes(path);
}

export function isSafeCtaLabel(label: string): boolean {
  const value = label.trim();
  return value.length >= 2 && value.length <= CTA_LABEL_MAX;
}
