/**
 * Shared AdSense configuration.
 *
 * Kept in a plain module (no 'use client') so it can be imported from server
 * components, route handlers and client components alike.
 *
 *   NEXT_PUBLIC_ADSENSE_CLIENT   ca-pub-XXXXXXXXXXXXXXXX   (publisher id)
 *   NEXT_PUBLIC_ADSENSE_SLOT     numeric ad-unit id used as the default slot
 *
 * The publisher id below is the account default and is public information (it
 * is served in /ads.txt anyway). The env var still wins when present so a
 * different account can be used on preview deployments.
 */

const FALLBACK_CLIENT = 'ca-pub-5883534617644283';

export const ADSENSE_CLIENT = (process.env.NEXT_PUBLIC_ADSENSE_CLIENT || FALLBACK_CLIENT).trim();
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
