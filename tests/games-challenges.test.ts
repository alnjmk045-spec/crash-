import { readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';
import { challengeProgress, CHALLENGES } from '../src/lib/games/challenges';
import { dayBounds } from '../src/lib/games/tournaments';
import type { SessionRow } from '../src/lib/games/library';

const NOW = new Date('2026-12-05T12:00:00+02:00'); // Saturday, Cairo
const ago = (h: number) => new Date(NOW.getTime() - h * 3600_000);
const s = (slug: string, score: number, submittedAt: Date, o: Partial<SessionRow> = {}): SessionRow => ({
  gameSlug: slug, status: 'SUBMITTED', score, maxScore: 100, durationMs: 1000,
  startedAt: submittedAt, submittedAt, ...o
});
const by = (list: SessionRow[]) => Object.fromEntries(challengeProgress(list, NOW).map((c) => [c.id, c]));

describe('challenges', () => {
  it('start at zero for a member who has played nothing (no invented progress)', () => {
    for (const c of challengeProgress([], NOW)) {
      expect(c.progress).toBe(0);
      expect(c.done).toBe(false);
    }
  });

  it('counts different games today and marks done at the target', () => {
    const p = by([s('a', 10, ago(1)), s('b', 10, ago(2)), s('a', 10, ago(3))]);
    expect(p['daily-three-games']!.progress).toBe(2);
    expect(p['daily-three-games']!.done).toBe(false);
    const q = by([s('a', 1, ago(1)), s('b', 1, ago(2)), s('c', 1, ago(3))]);
    expect(q['daily-three-games']!.done).toBe(true);
  });

  it('only rounds finished inside the window count: yesterday does not, unfinished does not', () => {
    const w = dayBounds(NOW);
    const yesterday = new Date(w.start.getTime() - 1000);
    const p = by([s('a', 1, yesterday), s('b', 1, ago(1), { status: 'STARTED' }), s('c', 1, ago(1))]);
    expect(p['daily-five-rounds']!.progress).toBe(1);
  });

  it('high score needs 80 percent of that session\'s own max', () => {
    expect(by([s('a', 79, ago(1))])['daily-high-score']!.done).toBe(false);
    expect(by([s('a', 80, ago(1))])['daily-high-score']!.done).toBe(true);
    expect(by([s('a', 5, ago(1), { maxScore: 0 })])['daily-high-score']!.done).toBe(false);
  });

  it('weekly: distinct Cairo days, and progress never exceeds the target', () => {
    const days = [0, 1, 2, 3, 4].map((d) => s('a', 1, new Date(NOW.getTime() - d * 3600_000)));
    expect(by(days)['weekly-five-days']!.progress).toBe(1); // same day, one distinct day
    const many = Array.from({ length: 30 }, (_, i) => s('a', 1, ago(i % 11)));
    const p = by(many)['weekly-twenty-rounds']!;
    expect(p.progress).toBeLessThanOrEqual(p.target);
  });

  it('every definition has a positive target and unique id', () => {
    expect(new Set(CHALLENGES.map((c) => c.id)).size).toBe(CHALLENGES.length);
    for (const c of CHALLENGES) expect(c.target).toBeGreaterThan(0);
  });

  it('challenge files never pay or write', () => {
    for (const f of ['src/lib/games/challenges.ts', 'src/app/api/games/challenges/route.ts', 'src/app/games/challenges/page.tsx']) {
      const t = readFileSync(join(__dirname, '..', f), 'utf8');
      expect(t, f).not.toMatch(/awardPoints|pointsLedger|earningsLedger|casinoLedger|pointsBalance/i);
      expect(t, f).not.toMatch(/\.(create|update|upsert|delete|createMany|updateMany|deleteMany)\(/);
    }
  });
});
