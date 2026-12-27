/**
 * Shared AdSense configuration.
 *
 * Kept in a plain module (no 'use client') so it can be imported from server
 * components, route handlers and client components alike.
 *
 *   NEXT_PUBLIC_ADSENSE_CLIENT   ca-pub-XXXXXXXXXXXXXXXX   (publisher id)
 *   NEXT_PUBLIC_ADSENSE_SLOT     numeric ad-unit id used as the default slot
 *
 * The publisher id comes from the environment only. It used to default to
 * ca-pub-5883534617644283, committed on 2026-11-29 by an earlier builder with a
 * setup document that called it "this account's publisher id" - but nothing in
 * the record ties it to the owner, and on 2026-12-27 AdSense answered "access
 * denied" for that id under the platform's own Google identity. An id we cannot
 * account for must not sit in the build, so /ads.txt says "not configured" and
 * no AdSense script loads until NEXT_PUBLIC_ADSENSE_CLIENT is set to an id we
 * hold.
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
