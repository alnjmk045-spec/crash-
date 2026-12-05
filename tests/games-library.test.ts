import { describe, expect, it, beforeEach } from 'vitest';
import {
  buildHistory, buildLibrary, categoryOf, gameStats, isNewGame, recentlyPlayed, toLibraryGame,
  totalsByUnit, unitFor, favouritesFirst, type GameRow, type SessionRow
} from '../src/lib/games/library';
import {
  EngineRegistryError, ORIGINAL_PROVIDER, getEngine, registerEngine, registerProvider,
  rejectClientOutcome, resetRegistry, type GameEngine
} from '../src/lib/games/engine';

const NOW = new Date('2026-12-05T10:00:00Z');
const day = (n: number) => new Date(NOW.getTime() - n * 86_400_000);
const row = (o: Partial<GameRow>): GameRow => ({
  slug: 's', titleAr: 'ا', titleEn: 'A', description: 'd', type: 'ARCADE', icon: null,
  pointsReward: 10, active: true, createdAt: day(100), ...o
});
const sess = (o: Partial<SessionRow>): SessionRow => ({
  gameSlug: 's', status: 'SUBMITTED', score: 10, maxScore: 100, durationMs: 10_000,
  startedAt: day(1), submittedAt: day(1), ...o
});

describe('library', () => {
  it('maps types to categories and balances; casino never shares a unit with skill', () => {
    expect(categoryOf('QUIZ')).toBe('knowledge');
    expect(categoryOf('CASINO_SLOTS')).toBe('casino');
    expect(unitFor('CASINO_DICE')).toBe('CASINO');
    expect(unitFor('ARCADE')).toBe('POINTS');
  });

  it('casino games carry no points reward and link to the casino', () => {
    const g = toLibraryGame(row({ slug: 'slots', type: 'CASINO_SLOTS', pointsReward: 50 }), NOW);
    expect(g.pointsReward).toBe(0);
    expect(g.href).toBe('/casino/slots');
  });

  it('hides casino when disabled and inactive games always', () => {
    const rows = [row({ slug: 'a' }), row({ slug: 'c', type: 'CASINO_DICE' }), row({ slug: 'x', active: false })];
    expect(buildLibrary(rows, { casinoEnabled: false }, NOW).map((g) => g.slug)).toEqual(['a']);
    expect(buildLibrary(rows, { casinoEnabled: true }, NOW).map((g) => g.slug)).toEqual(['a', 'c']);
  });

  it('flags new games within 14 days only', () => {
    expect(isNewGame(day(3), NOW)).toBe(true);
    expect(isNewGame(day(20), NOW)).toBe(false);
    expect(isNewGame(new Date(NOW.getTime() + 1000), NOW)).toBe(false);
    const rows = [row({ slug: 'old' }), row({ slug: 'fresh', createdAt: day(2) })];
    expect(buildLibrary(rows, { casinoEnabled: true, onlyNew: true }, NOW).map((g) => g.slug)).toEqual(['fresh']);
  });

  it('searches Arabic and English titles and filters by category', () => {
    const rows = [row({ slug: 'a', titleEn: 'Snake' }), row({ slug: 'b', titleAr: 'ذاكرة', type: 'MEMORY' })];
    expect(buildLibrary(rows, { casinoEnabled: true, q: 'snak' }, NOW).map((g) => g.slug)).toEqual(['a']);
    expect(buildLibrary(rows, { casinoEnabled: true, q: 'ذاكرة' }, NOW).map((g) => g.slug)).toEqual(['b']);
    expect(buildLibrary(rows, { casinoEnabled: true, category: 'puzzle' }, NOW).map((g) => g.slug)).toEqual(['b']);
  });

  it('puts favourites first and keeps order otherwise', () => {
    const out = favouritesFirst([{ slug: 'a' }, { slug: 'b' }, { slug: 'c' }], new Set(['c']));
    expect(out.map((g) => g.slug)).toEqual(['c', 'a', 'b']);
  });

  it('recently played: one entry per game, newest first, unsubmitted counts', () => {
    const out = recentlyPlayed([
      sess({ gameSlug: 'a', submittedAt: day(3) }),
      sess({ gameSlug: 'b', status: 'STARTED', submittedAt: null, startedAt: day(1) }),
      sess({ gameSlug: 'a', submittedAt: day(2) })
    ]);
    expect(out.map((r) => r.slug)).toEqual(['b', 'a']);
    expect(out[1]!.lastPlayedAt).toEqual(day(2));
    expect(recentlyPlayed([], 5)).toEqual([]);
  });

  it('history never sums skill points with casino balance', () => {
    const entries = buildHistory(
      [sess({ score: 40 }), sess({ score: 60 }), sess({ status: 'STARTED', score: 999 })],
      [{ game: 'DICE', betPoints: 100, payoutPoints: 0, status: 'SETTLED', createdAt: day(0) }]
    );
    expect(entries).toHaveLength(3);
    expect(entries[0]!.kind).toBe('casino');
    const t = totalsByUnit(entries);
    expect(t.POINTS).toEqual({ rounds: 2, staked: 0, returned: 100 });
    expect(t.CASINO).toEqual({ rounds: 1, staked: 100, returned: 0 });
  });

  it('stats come from real sessions and are empty when there are none', () => {
    expect(gameStats([])).toEqual([]);
    const [s] = gameStats([sess({ score: 20 }), sess({ score: 60, durationMs: 20_000 }), sess({ status: 'STARTED', score: 0 })]);
    expect(s).toMatchObject({ rounds: 3, submitted: 2, abandoned: 1, bestScore: 60, avgScore: 40, avgDurationSec: 15 });
    expect(s!.completionRate).toBe(0.67);
  });
});

describe('engine registry', () => {
  beforeEach(() => resetRegistry());
  const engine = (o: Partial<GameEngine> = {}): GameEngine => ({
    id: 'e1', providerId: ORIGINAL_PROVIDER.id, mode: 'skill', unit: 'POINTS',
    start: () => ({}), apply: (s) => s, settle: () => ({ score: 0 }), ...o
  });

  it('accepts original providers and refuses licensed ones with no licence reference', () => {
    registerProvider(ORIGINAL_PROVIDER);
    expect(() => registerProvider({ id: 'x', name: 'X', license: 'LICENSED', active: true })).toThrow(EngineRegistryError);
    registerProvider({ id: 'y', name: 'Y', license: 'LICENSED', licenseRef: 'CONTRACT-1', active: true });
  });

  it('refuses an unknown license value', () => {
    expect(() => registerProvider({ id: 'z', name: 'Z', license: 'SCRAPED' as never, active: true })).toThrow();
  });

  it('refuses engines from unknown or inactive providers', () => {
    expect(() => registerEngine(engine())).toThrow(/unknown provider/);
    registerProvider({ ...ORIGINAL_PROVIDER, active: false });
    expect(() => registerEngine(engine())).toThrow(/inactive/);
  });

  it('keeps casino and skill units apart', () => {
    registerProvider(ORIGINAL_PROVIDER);
    expect(() => registerEngine(engine({ mode: 'casino', unit: 'POINTS' }))).toThrow(/CASINO/);
    expect(() => registerEngine(engine({ mode: 'skill', unit: 'CASINO' }))).toThrow(/POINTS/);
    registerEngine(engine({ id: 'c', mode: 'casino', unit: 'CASINO' }));
    expect(getEngine('c')?.unit).toBe('CASINO');
    expect(() => registerEngine(engine({ id: 'c', mode: 'casino', unit: 'CASINO' }))).toThrow(/already/);
  });

  it('rejects any client-supplied outcome', () => {
    expect(() => rejectClientOutcome({ action: 'hit' })).not.toThrow();
    expect(() => rejectClientOutcome(null)).not.toThrow();
    for (const k of ['score', 'Outcome', 'payout', 'multiplier', 'win', 'balance']) {
      expect(() => rejectClientOutcome({ [k]: 1 })).toThrow(EngineRegistryError);
    }
  });
});
