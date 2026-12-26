import { GAMES, type GameEntry } from '@/lib/games/registry';

/**
 * The one games registry.
 *
 * Only games with a real board and a server-settled round, and the count is
 * computed here once so every screen quotes the same number.
 */
export const V5_GAMES: GameEntry[] = GAMES.filter((g) => g.mode === 'casino');

export const V5_GAME_COUNT = V5_GAMES.length;

export function gameBySlug(slug: string): GameEntry | undefined {
  return V5_GAMES.find((g) => g.slug === slug);
}

export const V5_GROUPS = [
  { key: 'modern', ar: 'ألعاب سريعة', en: 'Quick games' },
  { key: 'classic', ar: 'طاولات وبكرات', en: 'Tables and reels' }
] as const;

export function groupOf(game: GameEntry): 'modern' | 'classic' {
  return game.category === 'modern' ? 'modern' : 'classic';
}
