/**
 * Canonical public origin of the site.
 * Set NEXT_PUBLIC_SITE_URL in Vercel to override (e.g. a custom domain).
 */
export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || 'https://kemo-vip-predictor.vercel.app'
).replace(/\/+$/, '');
