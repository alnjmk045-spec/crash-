/**
 * Canonical public origin of the site.
 * Set NEXT_PUBLIC_SITE_URL in Vercel to override (e.g. a custom domain).
 */
export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || 'https://kemo-vip-predictor.vercel.app'
).replace(/\/+$/, '');

/** Social share banner (1200x630). The ?v= suffix busts WhatsApp/Facebook/Telegram preview caches. */
export const OG_ORIGIN = 'https://fortress-play.vercel.app';
export const OG_IMAGE_URL = `${OG_ORIGIN}/og-banner.jpg?v=4`;
export const OG_IMAGE_ALT = 'FORTRESS V4.0';
export const OG_IMAGE = { url: OG_IMAGE_URL, width: 1200, height: 630, alt: OG_IMAGE_ALT, type: 'image/jpeg' };
