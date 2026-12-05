import { readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';
import {
  badgeForRank, badgesFor, MIN_ENTRANTS_FOR_PLACES, rankStandings, recentWeeks, tournamentEligible, weekBounds, type WeekSession
} from '../src/lib/games/tournaments';

const src = (p: string) => readFileSync(join(__dirname, '..', p), 'utf8');
const cairo = (d: Date) =>
  d.toLocaleString('en-GB', { timeZone: 'Africa/Cairo', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

describe('weekly window (Cairo, Saturday start)', () => {
  it('starts and ends at Saturday 00:00 Cairo, seven days apart', () => {
    // Fri 2026-12-04 and Sat 2026-12-05 sit in different weeks.
    const fri = weekBounds(new Date('2026-12-04T20:00:00Z'));
    const sat = weekBounds(new Date('2026-12-05T10:30:00+02:00'));
    expect(cairo(fri.start)).toBe('Sat 00:00');
    expect(cairo(fri.end)).toBe('Sat 00:00');
    expect(sat.start.getTime()).toBe(fri.end.getTime());
    expect(sat.end.getTime() - sat.start.getTime()).toBe(7 * 86_400_000);
  });

  it('a moment just before Saturday midnight Cairo belongs to the old week', () => {
    const w = weekBounds(new Date('2026-12-04T21:59:59Z')); // 23:59:59 Cairo (UTC+2)
    expect(w.end.toISOString()).toBe('2026-12-04T22:00:00.000Z');
    expect(weekBounds(new Date('2026-12-04T22:00:00Z')).start.toISOString()).toBe('2026-12-04T22:00:00.000Z');
  });

  it('lists recent weeks newest first with no gaps', () => {
    const ws = recentWeeks(4, new Date('2026-12-05T10:00:00+02:00'));
    expect(ws).toHaveLength(4);
    for (let i = 0; i < 3; i++) expect(ws[i + 1]!.end.getTime()).toBe(ws[i]!.start.getTime());
  });

  it('copes with a DST change inside the window (every week is 6 to 8 days of 24h)', () => {
    for (const d of ['2026-04-23T12:00:00Z', '2026-10-30T12:00:00Z', '2026-04-25T12:00:00Z']) {
      const w = weekBounds(new Date(d));
      expect(cairo(w.start)).toBe('Sat 00:00');
      expect(cairo(w.end)).toBe('Sat 00:00');
      const days = (w.end.getTime() - w.start.getTime()) / 86_400_000;
      expect(days).toBeGreaterThan(6.9);
      expect(days).toBeLessThan(7.1);
    }
  });
});

describe('standings and badges', () => {
  const week = weekBounds(new Date('2026-12-02T12:00:00Z'));
  const at = (h: number) => new Date(week.start.getTime() + h * 3600_000);
  const s = (userId: string, score: number, h: number): WeekSession => ({ userId, score, submittedAt: at(h) });

  it('one row per player, best score, earlier time wins a tie', () => {
    const r = rankStandings([s('a', 50, 1), s('a', 80, 5), s('b', 80, 3), s('c', 20, 2)], week);
    expect(r.map((x) => [x.userId, x.best, x.rank])).toEqual([['b', 80, 1], ['a', 80, 2], ['c', 20, 3]]);
  });

  it('ignores sessions outside the week', () => {
    const out = { userId: 'z', score: 999, submittedAt: new Date(week.end.getTime()) };
    expect(rankStandings([out, s('a', 1, 1)], week).map((x) => x.userId)).toEqual(['a']);
    expect(rankStandings([], week)).toEqual([]);
  });

  it('maps rank to a badge', () => {
    expect([1, 2, 3, 4, 50].map((r) => badgeForRank(r, 50))).toEqual(['WINNER', 'PODIUM', 'PODIUM', 'PARTICIPANT', 'PARTICIPANT']);
  });

  it('a lone player, or two players, get no trophy: places need 3 entrants', () => {
    expect(MIN_ENTRANTS_FOR_PLACES).toBe(3);
    expect(badgeForRank(1, 1)).toBe('PARTICIPANT');
    expect(badgeForRank(1, 2)).toBe('PARTICIPANT');
    expect(badgeForRank(1, 3)).toBe('WINNER');
  });

  it('awards badges only for finished weeks', () => {
    const weeks = recentWeeks(2, new Date(week.start.getTime() + 86_400_000));
    const prev = weeks[1]!;
    const sessions = new Map([
      ['g', [
        { userId: 'me', score: 90, submittedAt: new Date(prev.start.getTime() + 1000) },
        { userId: 'x', score: 10, submittedAt: new Date(prev.start.getTime() + 2000) },
        { userId: 'y', score: 20, submittedAt: new Date(prev.start.getTime() + 3000) },
        { userId: 'me', score: 99, submittedAt: new Date(weeks[0]!.start.getTime() + 1000) }
      ]]
    ]);
    const now = new Date(weeks[0]!.start.getTime() + 86_400_000);
    const b = badgesFor('me', sessions, weeks, now);
    expect(b).toHaveLength(1);
    expect(b[0]).toMatchObject({ gameSlug: 'g', kind: 'WINNER', rank: 1, of: 3 });
    const solo = new Map([['g', [{ userId: 'me', score: 90, submittedAt: new Date(prev.start.getTime() + 1000) }]]]);
    expect(badgesFor('me', solo, weeks, now)[0]).toMatchObject({ kind: 'PARTICIPANT', of: 1 });
    expect(badgesFor('nobody', sessions, weeks, now)).toEqual([]);
  });

  it('casino and daily-challenge games get no tournament', () => {
    expect(tournamentEligible('CASINO_SLOTS')).toBe(false);
    expect(tournamentEligible('DAILY_CHALLENGE')).toBe(false);
    expect(tournamentEligible('ARCADE')).toBe(true);
  });
});

describe('tournaments never pay or write', () => {
  const files = [
    'src/lib/games/tournaments.ts',
    'src/lib/games/tournaments-data.ts',
    'src/app/api/games/tournaments/route.ts',
    'src/app/games/tournaments/page.tsx'
  ];
  it('no file touches points, ledgers or writes to the database', () => {
    for (const f of files) {
      const t = src(f);
      expect(t, f).not.toMatch(/awardPoints|pointsLedger|earningsLedger|casinoLedger|pointsBalance/i);
      expect(t, f).not.toMatch(/\.(create|update|upsert|delete|createMany|updateMany|deleteMany)\(/);
    }
  });
  it('other players are only listed while the leaderboard flag is on', () => {
    expect(src('src/app/api/games/tournaments/route.ts')).toContain('LEADERBOARD_ENABLED &&');
    expect(src('src/app/games/tournaments/page.tsx')).toContain('LEADERBOARD_ENABLED &&');
  });
});
