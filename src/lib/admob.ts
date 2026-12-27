/**
 * AdMob (Google Mobile Ads) rewarded-ads configuration + reward tokens.
 *
 * AdMob only serves ads inside a **native** Android/iOS app. FORTRESS is a
 * Next.js web app, so the ads are shown by the thin native wrapper in
 * `mobile/android` (a WebView that loads the production site and bridges the
 * rewarded ad back to the page). The browser build keeps working: it simply
 * reports that rewarded ads are unavailable.
 *
 * Security model
 * --------------
 * The page never decides how many points it earned. It asks this server for a
 * short-lived, HMAC-signed `custom_data` token, hands it to the native SDK, and
 * the SDK forwards it to Google. When the user finishes watching, Google calls
 * our SSV endpoint (`/api/ads/rewarded/ssv`) with that token plus a signed
 * payload; only then are points credited. A forged browser request can create a
 * token but can never produce a valid Google signature, so it earns nothing.
 *
 *   NEXT_PUBLIC_ADMOB_APP_ID        ca-app-pub-XXXXXXXX~YYYYYYYY  (app id)
 *   NEXT_PUBLIC_ADMOB_REWARDED_UNIT ca-app-pub-XXXXXXXX/ZZZZZZZZ  (ad unit)
 *   ADMOB_SSV_SECRET                random secret used to sign custom_data
 */

import crypto from 'node:crypto';

const FALLBACK_APP_ID = 'ca-app-pub-5883534617644283~1318334877';
const FALLBACK_REWARDED_UNIT = 'ca-app-pub-5883534617644283/9705246300';

export const ADMOB_APP_ID = (process.env.NEXT_PUBLIC_ADMOB_APP_ID || FALLBACK_APP_ID).trim();
export const ADMOB_REWARDED_UNIT = (
  process.env.NEXT_PUBLIC_ADMOB_REWARDED_UNIT || FALLBACK_REWARDED_UNIT
).trim();

/**
 * Points credited for one fully-watched rewarded ad: NONE, while the publisher
 * account behind the unit is not ours.
 *
 * The app id and the rewarded unit below were committed on 2026-11-29/30 by an
 * earlier builder (0976bd24 and 0226b3f7) as an "account default", together
 * with a setup guide that called the publisher id "this account's". Nothing in
 * the record ties it to the owner: no message from him ever mentions the id,
 * and on 2026-12-27, under the platform's own Google identity
 * (support.fortress@gmail.com), apps.admob.com answered with the AdMob signup
 * flow instead of a console, and AdSense answered "access denied" for
 * pub-5883534617644283. So that account belongs to someone else: every
 * impression this unit serves pays them, and every point we credit against it
 * is paid out of nothing.
 *
 * Hence zero. The unit id stays, behind env (NEXT_PUBLIC_ADMOB_REWARDED_UNIT),
 * so nothing has to be rewritten once an account of the platform's own exists
 * and a real Egypt eCPM can be measured.
 */
export const REWARDED_POINTS = 0;

/** Hard daily ceiling for rewarded ads. Zero while the switch is off. */
export const REWARDED_DAILY_CAP = 0;

/**
 * The hard switch for rewarded video. See the note on REWARDED_POINTS: it stays
 * false until a publisher account of the platform's own is verified.
 */
export const REWARDED_ADS_ENABLED = false;

/** True only when the surface is switched on AND pays something for a view. */
export function rewardedPays(): boolean {
  return REWARDED_ADS_ENABLED && REWARDED_POINTS > 0;
}

/** Minimum seconds between two rewarded ads for the same account. */
export const REWARDED_MIN_INTERVAL_SEC = 45;

/** How long a reward token stays valid (the SDK may load the ad slowly). */
export const REWARD_TOKEN_TTL_SEC = 60 * 30;

/** True when both ids look like real AdMob ids. */
export function admobConfigured(): boolean {
  return /^ca-app-pub-\d{10,20}~\d{6,20}$/.test(ADMOB_APP_ID) && /^ca-app-pub-\d{10,20}\/\d{6,20}$/.test(ADMOB_REWARDED_UNIT);
}

function secret(): string {
  const s = process.env.ADMOB_SSV_SECRET || process.env.AUTH_SECRET;
  if (!s) throw new Error('ADMOB_SSV_SECRET (or AUTH_SECRET) must be set');
  return s;
}

function b64url(buf: Buffer): string {
  return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromB64url(s: string): Buffer {
  return Buffer.from(s.replace(/-/g, '+').replace(/_/g, '/'), 'base64');
}

function sign(payload: string): string {
  return b64url(crypto.createHmac('sha256', secret()).update(payload).digest());
}

export type RewardToken = { userId: string; issuedAt: number };

/**
 * Builds the `custom_data` string handed to the AdMob SDK.
 * Format: `v1.<userId>.<issuedAtSeconds>.<hmac>` — URL-safe on purpose, AdMob
 * round-trips it verbatim in the SSV callback.
 */
export function signRewardToken(userId: string, now = Date.now()): string {
  const issuedAt = Math.floor(now / 1000);
  const payload = `v1.${userId}.${issuedAt}`;
  return `${payload}.${sign(payload)}`;
}

/** Returns the token payload, or null when the token is forged/expired. */
export function verifyRewardToken(token: string, now = Date.now()): RewardToken | null {
  if (typeof token !== 'string' || token.length > 300) return null;
  const parts = token.split('.');
  if (parts.length !== 4 || parts[0] !== 'v1') return null;
  const [, userId, issuedAtRaw, mac] = parts as [string, string, string, string];
  if (!/^[A-Za-z0-9_-]{5,64}$/.test(userId)) return null;
  const issuedAt = Number(issuedAtRaw);
  if (!Number.isInteger(issuedAt)) return null;

  const expected = sign(`v1.${userId}.${issuedAt}`);
  const a = Buffer.from(mac);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

  const ageSec = Math.floor(now / 1000) - issuedAt;
  if (ageSec < -60 || ageSec > REWARD_TOKEN_TTL_SEC) return null;

  return { userId, issuedAt };
}

/** Public (non-secret) config handed to the client component. */
export function admobPublicConfig() {
  return {
    configured: admobConfigured(),
    appId: ADMOB_APP_ID,
    rewardedUnit: ADMOB_REWARDED_UNIT,
    pointsPerAd: REWARDED_POINTS,
    dailyCap: REWARDED_DAILY_CAP,
    minIntervalSec: REWARDED_MIN_INTERVAL_SEC
  };
}

/** Extracts the userId from an AdMob `custom_data` value, if it is ours. */
export function userIdFromCustomData(customData: string | null | undefined): string | null {
  if (!customData) return null;
  const decoded = decodeURIComponent(customData);
  const parsed = verifyRewardToken(decoded);
  return parsed ? parsed.userId : null;
}
