import { readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';
import { existsSync } from 'fs';
import { ALLOWED_CTA_ROUTES, CTA_LABEL_MAX, isInternalRoute, isSafeCtaLabel } from '../src/lib/cta';

const src = (p: string) => readFileSync(join(__dirname, '..', 'src', p), 'utf8');
const repo = (p: string) => readFileSync(join(__dirname, '..', p), 'utf8');

describe('post button destination', () => {
  it('accepts the internal sections we ship', () => {
    for (const href of ['/earn', '/download', '/games', '/casino', '/downloads/fortress-v3.apk', '/polls?tab=open']) {
      expect(isInternalRoute(href), href).toBe(true);
    }
  });

  it('only lists routes that really exist', () => {
    for (const route of ALLOWED_CTA_ROUTES) {
      const target = route.startsWith('/downloads/')
        ? join(__dirname, '..', 'public', route)
        : join(__dirname, '..', 'src', 'app', route, 'page.tsx');
      expect(existsSync(target), route).toBe(true);
    }
  });

  it('refuses an internal path that is not a shipped section', () => {
    expect(isInternalRoute('/v/abc123')).toBe(false);
    expect(isInternalRoute('/admin')).toBe(false);
    expect(isInternalRoute('/nope')).toBe(false);
  });

  it('refuses anything that leaves the app', () => {
    for (const href of [
      'https://evil.example/promo',
      'http://fortress-play.vercel.app/earn',
      '//evil.example/earn',
      'javascript:alert(1)',
      'data:text/html,hi',
      'ftp://files.example',
      'earn',
      '',
      '/earn with space',
      '/earn"onmouseover="x',
      '/a\\b'
    ]) {
      expect(isInternalRoute(href), href).toBe(false);
    }
  });

  it('keeps the button label short and non-empty', () => {
    expect(isSafeCtaLabel('حمّل التطبيق')).toBe(true);
    expect(isSafeCtaLabel(' ابدأ من هنا ')).toBe(true);
    expect(isSafeCtaLabel('x')).toBe(false);
    expect(isSafeCtaLabel('ا'.repeat(CTA_LABEL_MAX + 1))).toBe(false);
  });
});

describe('post button plumbing', () => {
  it('stores the button with the post', () => {
    const schema = repo('prisma/schema.prisma');
    expect(schema).toMatch(/ctaLabel\s+String\?/);
    expect(schema).toMatch(/ctaHref\s+String\?/);
    expect(repo('prisma/migrations/20261240000002_video_cta/migration.sql')).toContain('"ctaHref"');
    expect(src('lib/videos.ts')).toContain('ctaHref: v.ctaHref');
  });

  it('refuses an external destination at the publish route', () => {
    const route = src('app/api/admin/autopilot/publish/route.ts');
    expect(route).toContain('isInternalRoute(ctaHref)');
    expect(route).toContain('CTA_NOT_INTERNAL');
    expect(route).toContain('ctaLabel: ctaLabel || null');
  });

  it('renders the button under the picture in the feed, the shorts feed and the watch page', () => {
    expect(src('components/VideoCard.tsx')).toContain('video.ctaHref');
    expect(src('app/shorts/page.tsx')).toContain('s.ctaHref');
    expect(src('components/WatchStage.tsx')).toContain('video.ctaHref');
  });

  it('never lets the button sit on the artwork', () => {
    const shorts = src('app/shorts/page.tsx');
    // The picture is contained and leaves a band at the bottom of the card;
    // the button lives in that band, inside the caption block.
    // An image post is normal flow: picture, caption, button, nothing overlaid.
    expect(shorts).toContain('relative w-full snap-start bg-ink-950 py-3');
    expect(shorts).not.toContain('bottom-60');
    expect(shorts).not.toContain('pb-56');
    expect(shorts).toContain('mx-auto w-full rounded-xl bg-ink-950 object-contain');
    expect(shorts).not.toContain('absolute inset-x-4 bottom-32');
    // Feed cards show the whole poster instead of cropping it.
    expect(src('components/VideoCard.tsx')).toContain("video.mediaKind === 'IMAGE' ? 'object-contain'");
  });

  it('gives the announcement rules an evening tick', () => {
    expect(src('app/api/cron/daily-nudge/route.ts')).toContain('runDueRules(10)');
  });

  it('exposes the button in the admin publish panel', () => {
    const page = src('app/admin/autopilot/page.tsx');
    expect(page).toContain('postCtaLabel');
    expect(page).toContain('postCtaHref');
  });
});
