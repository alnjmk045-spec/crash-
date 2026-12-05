import { readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';
import { composeAnnouncement } from '../src/lib/autopilot';
import { ANNOUNCEMENT_RULES, firstRunAt } from '../src/lib/autopilot-announcements';

const src = (p: string) => readFileSync(join(__dirname, '..', 'src', p), 'utf8');
const repo = (p: string) => readFileSync(join(__dirname, '..', p), 'utf8');

/** Copy that promises money is a promise the platform cannot keep. */
const MONEY = /جنيه|دولار|فلوس|كاش|ريال|دخل مضمون/;
/** Casino words are banned in user-facing copy. */
const CASINO = /فيشات|شيبس|رقائق/;

describe('announcement copy', () => {
  it('speaks with the rule headline and message', () => {
    const copy = composeAnnouncement(
      { headline: 'عنوان', message: 'نص الرسالة', ctaLink: '/rewards' },
      0
    );
    expect(copy.title).toBe('عنوان');
    expect(copy.body).toBe('نص الرسالة');
    expect(copy.link).toBe('/rewards');
    expect(copy.image).toContain('kind=announce');
  });

  it('rotates the variants so consecutive sends never repeat', () => {
    const rule = { headline: 'ع', message: 'الأول\n---\nالثاني\n---\nالثالث', ctaLink: '/' };
    const bodies = [0, 1, 2, 3].map((v) => composeAnnouncement(rule, v).body);
    expect(bodies.slice(0, 3)).toEqual(['الأول', 'الثاني', 'الثالث']);
    expect(bodies[3]).toBe('الأول');
  });

  it('falls back to a plain notice when the rule carries no copy', () => {
    const copy = composeAnnouncement({ headline: null, message: null, ctaLink: '' }, 0);
    expect(copy.title).toContain('FORTRESS');
    expect(copy.body.length).toBeGreaterThan(0);
    expect(copy.link).toBe('/');
  });
});

describe('seeded announcement rules', () => {
  it('ships a small, calm first set', () => {
    expect(ANNOUNCEMENT_RULES.length).toBe(3);
    for (const rule of ANNOUNCEMENT_RULES) {
      expect(rule.kind).toBe('ANNOUNCE');
      expect(rule.maxPerDay).toBe(1);
      expect(rule.everyHours).toBeGreaterThanOrEqual(24);
      expect(rule.ctaLink.startsWith('/')).toBe(true);
      expect(rule.headline.length).toBeGreaterThan(4);
      expect(rule.message.length).toBeGreaterThan(20);
    }
  });

  it('never promises money or mentions casino words', () => {
    for (const rule of ANNOUNCEMENT_RULES) {
      const text = `${rule.headline} ${rule.message} ${rule.ctaText}`;
      expect(MONEY.test(text), rule.name).toBe(false);
      expect(CASINO.test(text), rule.name).toBe(false);
    }
  });

  it('never sends to the public channel more than once a week', () => {
    for (const rule of ANNOUNCEMENT_RULES) {
      if (rule.toChannel) expect(rule.everyHours).toBeGreaterThanOrEqual(168);
    }
  });

  it('schedules the first run in the future', () => {
    const now = new Date('2026-12-04T21:00:00Z');
    for (const rule of ANNOUNCEMENT_RULES) {
      const at = firstRunAt(rule, now);
      expect(at.getTime()).toBeGreaterThan(now.getTime());
      expect(at.getUTCHours()).toBe(rule.firstRunHourUtc);
    }
  });
});

describe('image posts in the feed', () => {
  it('gives a post an image kind', () => {
    const schema = repo('prisma/schema.prisma');
    expect(schema).toContain('enum MediaKind');
    expect(schema).toMatch(/mediaKind\s+MediaKind\s+@default\(VIDEO\)/);
  });

  it('renders an image post as a picture, not a player', () => {
    expect(src('app/shorts/page.tsx')).toContain("s.mediaKind === 'IMAGE'");
    expect(src('components/WatchStage.tsx')).toContain("video.mediaKind === 'IMAGE'");
    expect(src('lib/videos.ts')).toContain('mediaKind: v.mediaKind');
  });

  it('publishes only through a staff-gated route, and always published', () => {
    const route = src('app/api/admin/autopilot/publish/route.ts');
    expect(route).toContain("requirePermission(user, 'videos.moderate')");
    expect(route).toContain("mediaKind: 'IMAGE'");
    expect(route).toContain("status: 'PUBLISHED'");
    expect(route).toContain('isSafeMediaUrl');
  });

  it('keeps the autopilot from publishing on its own', () => {
    const lib = src('lib/autopilot.ts');
    expect(lib).not.toContain('video.create');
    expect(src('lib/autopilot-content.ts')).not.toContain("status: 'PUBLISHED'");
  });
});
