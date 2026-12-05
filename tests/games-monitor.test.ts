import { readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';
import { gameHealth, percentile, type MonitorSession } from '../src/lib/games/monitor';

const NOW = new Date('2026-12-05T12:00:00Z');
const ago = (min: number) => new Date(NOW.getTime() - min * 60_000);
const s = (o: Partial<MonitorSession> & { gameSlug: string }): MonitorSession => ({
  status: 'SUBMITTED', score: 10, maxScore: 100, durationMs: 20_000, startedAt: ago(60), ...o
});

describe('game monitor', () => {
  it('reports no rounds, no shares and a NO_ROUNDS flag for an unplayed game', () => {
    const [h] = gameHealth(['a'], [], NOW);
    expect(h).toMatchObject({ rounds24h: 0, rounds7d: 0, abandonedShare: null, maxScoreShare: null, flags: ['NO_ROUNDS_7D'] });
  });

  it('counts windows and ignores other games', () => {
    const [h] = gameHealth(['a'], [s({ gameSlug: 'a' }), s({ gameSlug: 'a', startedAt: ago(3 * 1440) }), s({ gameSlug: 'b' }), s({ gameSlug: 'a', startedAt: ago(9 * 1440) })], NOW);
    expect(h).toMatchObject({ rounds24h: 1, rounds7d: 2, finished7d: 2 });
  });

  it('a round still in progress is not counted as abandoned; an old unfinished one is', () => {
    const live = gameHealth(['a'], [s({ gameSlug: 'a', status: 'STARTED', startedAt: ago(2) })], NOW)[0]!;
    expect(live.abandonedShare).toBeNull();
    const old = gameHealth(['a'], [s({ gameSlug: 'a', status: 'STARTED', startedAt: ago(30) }), s({ gameSlug: 'a' })], NOW)[0]!;
    expect(old.abandonedShare).toBe(0.5);
  });

  it('flags many max scores and high abandonment only with enough rounds', () => {
    const few = Array.from({ length: 5 }, () => s({ gameSlug: 'a', score: 100 }));
    expect(gameHealth(['a'], few, NOW)[0]!.flags).toEqual([]);
    const many = Array.from({ length: 12 }, () => s({ gameSlug: 'a', score: 100 }));
    expect(gameHealth(['a'], many, NOW)[0]!.flags).toContain('MANY_MAX_SCORES');
    const quit = Array.from({ length: 12 }, () => s({ gameSlug: 'a', status: 'STARTED', startedAt: ago(60) }));
    expect(gameHealth(['a'], quit, NOW)[0]!.flags).toContain('HIGH_ABANDON_RATE');
  });

  it('percentiles', () => {
    expect(percentile([], 95)).toBe(0);
    expect(percentile([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 95)).toBe(10);
    expect(percentile([5], 50)).toBe(5);
  });

  it('the board is staff-only, read-only and says what it cannot count', () => {
    const read = (p: string) => readFileSync(join(__dirname, '..', p), 'utf8');
    expect(read('src/app/api/games/monitor/route.ts')).toContain('requireStaff()');
    expect(read('src/app/games/monitor/page.tsx')).toContain('notFound()');
    for (const f of ['src/lib/games/monitor.ts', 'src/app/api/games/monitor/route.ts', 'src/app/games/monitor/page.tsx']) {
      expect(read(f), f).not.toMatch(/\.(create|update|upsert|delete|createMany|updateMany|deleteMany)\(/);
      expect(read(f), f).not.toMatch(/awardPoints|ledger/i);
    }
  });
});
