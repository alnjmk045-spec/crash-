import { describe, expect, it } from 'vitest';
import { GAMES, GAME_CATEGORIES } from '@/lib/games/registry';
import { filterCasinoGames } from '@/components/casino/CasinoGameGrid';

describe('FORTRESS casino lobby catalogue', () => {
  it('keeps every game uniquely addressable', () => {
    const slugs = GAMES.map((game) => game.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    expect(GAMES.length).toBeGreaterThan(0);
  });

  it('has valid category metadata and server game kinds', () => {
    for (const game of GAMES) {
      expect(GAME_CATEGORIES.some((category) => category.key === game.category)).toBe(true);
      expect(game.titleAr.trim().length).toBeGreaterThan(0);
      expect(game.titleEn.trim().length).toBeGreaterThan(0);
      if (game.mode === 'casino') expect(game.casinoKind).toBeTruthy();
    }
  });

  it('filters by category and Arabic or English search text', () => {
    expect(filterCasinoGames(GAMES, 'modern', '').every((game) => game.category === 'modern')).toBe(true);
    expect(filterCasinoGames(GAMES, 'all', 'Crash').map((game) => game.slug)).toContain('crash');
    expect(filterCasinoGames(GAMES, 'all', 'الألغام').map((game) => game.slug)).toContain('mines');
  });

  it('returns no matches for an unknown query and all games for a blank query', () => {
    expect(filterCasinoGames(GAMES, 'all', 'not-a-real-game')).toHaveLength(0);
    expect(filterCasinoGames(GAMES, 'all', '   ')).toHaveLength(GAMES.length);
  });
});
