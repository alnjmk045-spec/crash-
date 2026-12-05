import { readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';
import { aggregate, howItWorks, myBest, toDetail } from '../src/lib/games/game-page';

const sess = (userId: string, score: number, status = 'SUBMITTED', durationMs = 10_000) => ({ userId, score, status, maxScore: 100, durationMs });

describe('per-game page', () => {
  it('has zeros, not invented numbers, when nobody has played', () => {
    expect(aggregate([])).toEqual({ rounds: 0, finished: 0, players: 0, bestScore: 0, avgScore: 0, avgDurationSec: 0 });
    expect(myBest([], 'u')).toBeNull();
  });

  it('aggregates finished rounds only and counts distinct players', () => {
    const a = aggregate([sess('a', 40), sess('a', 80, 'SUBMITTED', 20_000), sess('b', 10), sess('c', 99, 'STARTED')]);
    expect(a).toMatchObject({ rounds: 4, finished: 3, players: 2, bestScore: 80, avgScore: 43, avgDurationSec: 13 });
    expect(myBest([sess('a', 40), sess('a', 80), sess('b', 99)], 'a')).toBe(80);
    expect(myBest([sess('a', 5, 'STARTED')], 'a')).toBeNull();
  });

  it('describes scoring and verification truthfully per type', () => {
    expect(howItWorks('MEMORY', { pairs: 6 }, 15).scoring[0]).toContain('60');
    expect(howItWorks('MEMORY', null, 15).verification).toContain('الخادم');
    expect(howItWorks('QUIZ', { questions: [1, 2, 3] }, 20).scoring[0]).toContain('3');
    expect(howItWorks('REACTION', { rounds: 5 }, 10).verification).toContain('زمن الاتصال');
    expect(howItWorks('ARCADE', null, 10).verification).toContain('تُعاد على الخادم');
    const casino = howItWorks('CASINO_SLOTS', null, 50);
    expect(casino.scoring.join(' ')).not.toContain('مكافأة');
  });

  it('maps a row to a detail with the right balance unit', () => {
    const d = toDetail({ slug: 's', titleAr: 'ا', titleEn: 'A', description: 'd', type: 'ARCADE', icon: null, pointsReward: 10 });
    expect(d).toMatchObject({ icon: '🎮', unit: 'POINTS', category: 'arcade' });
  });

  it('the page is read-only, hides casino and shows no player names', () => {
    const page = readFileSync(join(__dirname, '..', 'src/app/games/[slug]/details/page.tsx'), 'utf8');
    expect(page).toContain('isCasinoType(game.type)) notFound()');
    expect(page).not.toMatch(/\.(create|update|upsert|delete|createMany|updateMany|deleteMany)\(/);
    expect(page).not.toMatch(/awardPoints|ledger|username|displayName/i);
  });
});
