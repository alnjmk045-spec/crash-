/**
 * Shared AdSense configuration.
 *
 * Kept in a plain module (no 'use client') so it can be imported from server
 * components, route handlers and client components alike.
 *
 *   NEXT_PUBLIC_ADSENSE_CLIENT   ca-pub-XXXXXXXXXXXXXXXX   (publisher id)
 *   NEXT_PUBLIC_ADSENSE_SLOT     numeric ad-unit id used as the default slot
 */

export const ADSENSE_CLIENT = (process.env.NEXT_PUBLIC_ADSENSE_CLIENT || '').trim();
export const ADSENSE_DEFAULT_SLOT = (process.env.NEXT_PUBLIC_ADSENSE_SLOT || '').trim();

/** True when a publisher id looks like a real AdSense client id. */
export function adsenseReady(): boolean {
  return /^ca-pub-\d{10,20}$/.test(ADSENSE_CLIENT);
}

/** Numeric publisher id without the `ca-pub-` prefix, for ads.txt. */
export function adsensePublisherId(): string | null {
  const m = /^ca-pub-(\d{10,20})$/.exec(ADSENSE_CLIENT);
  return m ? m[1] : null;
}
