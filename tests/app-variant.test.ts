import { describe, expect, it } from 'vitest';
import {
  isPlayBlockedPath,
  isApiPath,
  normalizeVariantPath,
  variantFromUserAgent,
  PLAY_BLOCKED_PATHS
} from '@/lib/app-variant';

const playUa = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36 FortressApp/4.0 FortressPlay/1.0';
const webUa = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36';

describe('app variant detection', () => {
  it('recognises the Play build from its user agent', () => {
    expect(variantFromUserAgent(playUa)).toBe('play');
  });

  it('leaves a normal browser on the website variant', () => {
    expect(variantFromUserAgent(webUa)).toBe('web');
    expect(variantFromUserAgent('')).toBe('web');
    expect(variantFromUserAgent(null)).toBe('web');
  });

  it('does not treat the old sideloaded app as the Play build', () => {
    expect(variantFromUserAgent('Mozilla/5.0 FortressApp/3.0')).toBe('web');
  });
});

describe('paths the Play build must not reach', () => {
  it('blocks casino and club, including their subpaths', () => {
    expect(isPlayBlockedPath('/casino')).toBe(true);
    expect(isPlayBlockedPath('/casino/blackjack')).toBe(true);
    expect(isPlayBlockedPath('/club')).toBe(true);
    expect(isPlayBlockedPath('/club/play/crash')).toBe(true);
    expect(isPlayBlockedPath('/api/casino/bet')).toBe(true);
    expect(isPlayBlockedPath('/api/club/deposit')).toBe(true);
    // The v5 family reaches the same boards from a new lobby, so the whole
    // family is closed to the store build: the lobby, the play frame and every
    // board under it, including the eight staged ones.
    expect(isPlayBlockedPath('/v5')).toBe(true);
    expect(isPlayBlockedPath('/v5/play')).toBe(true);
    expect(isPlayBlockedPath('/v5/casino')).toBe(true);
    for (const slug of ['aviator', 'sic-bo', 'keno', 'baccarat', 'dice', 'coin-flip', 'scratch-cards', 'color-prediction']) {
      expect(isPlayBlockedPath(`/v5/casino/${slug}`)).toBe(true);
    }
    expect(isPlayBlockedPath('/v5/wallet')).toBe(true);
    expect(isPlayBlockedPath('/v5/activity')).toBe(true);
  });

  it('leaves the paid clubs feature (points only) alone', () => {
    expect(isPlayBlockedPath('/clubs')).toBe(false);
    expect(isPlayBlockedPath('/api/clubs')).toBe(false);
    expect(isPlayBlockedPath('/clubs/gold')).toBe(false);
  });

  it('blocks every route to buying points with money', () => {
    expect(isPlayBlockedPath('/topup')).toBe(true);
    expect(isPlayBlockedPath('/api/topups')).toBe(true);
    expect(isPlayBlockedPath('/premium')).toBe(true);
    expect(isPlayBlockedPath('/api/membership')).toBe(true);
    expect(isPlayBlockedPath('/api/store/orders')).toBe(true);
    expect(isPlayBlockedPath('/promotions')).toBe(true);
    expect(isPlayBlockedPath('/api/promotions')).toBe(true);
  });

  it('blocks every route that turns points into money', () => {
    expect(isPlayBlockedPath('/withdraw')).toBe(true);
    expect(isPlayBlockedPath('/api/points/redeem')).toBe(true);
    expect(isPlayBlockedPath('/api/earnings')).toBe(true);
    expect(isPlayBlockedPath('/api/earnings/payout')).toBe(true);
  });

  it('blocks the sideloaded APK and its self-update manifest', () => {
    expect(isPlayBlockedPath('/download')).toBe(true);
    expect(isPlayBlockedPath('/downloads/fortress-v3.apk')).toBe(true);
    expect(isPlayBlockedPath('/downloads/version.json')).toBe(true);
    expect(isPlayBlockedPath('/api/app/version')).toBe(true);
  });

  it('keeps the app surfaces a Play build is allowed to have', () => {
    for (const p of [
      '/',
      '/wallet',
      '/messages',
      '/promotions-x',
      '/tasks',
      '/videos/abc/comments',
      '/api/points',
      '/api/store/points',
      '/account/delete',
      '/privacy',
      '/terms'
    ]) {
      expect(isPlayBlockedPath(p), p).toBe(false);
    }
  });

  it('normalises case, trailing slashes and query strings before matching', () => {
    expect(normalizeVariantPath('/Casino/?x=1')).toBe('/casino');
    expect(isPlayBlockedPath('/CASINO')).toBe(true);
    expect(isPlayBlockedPath('/casino/')).toBe(true);
    expect(isPlayBlockedPath('/api/points/redeem?x=1')).toBe(true);
    expect(isApiPath('/api/casino/bet')).toBe(true);
    expect(isApiPath('/casino')).toBe(false);
  });

  it('never lists a bare prefix that would swallow an unrelated route', () => {
    for (const p of PLAY_BLOCKED_PATHS) {
      expect(p.startsWith('/')).toBe(true);
      expect(p.length).toBeGreaterThan(1);
    }
  });
});
