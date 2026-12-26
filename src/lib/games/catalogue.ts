import { prisma } from '@/lib/db';
import type { GameType } from '@prisma/client';
import { ARCADE_GAMES_ENABLED } from '@/lib/feature-flags';

/**
 * One definition of "a game you can actually open today". The games index, the
 * home rail and every count on the site read this, so the number a visitor sees
 * is the number of cards they can tap - never a second, larger figure.
 */
export const CASINO_TYPES: GameType[] = [
  'CASINO_SLOTS',
  'CASINO_ROULETTE',
  'CASINO_DICE',
  'CASINO_CRASH',
  'CASINO_PLINKO',
  'CASINO_BLACKJACK'
];

/**
 * The catalogue is the real games only. The chips casino lives in its own
 * module with its own currency, so its rows are never counted here and never
 * shown as game cards: a casino card is a dead end for anyone who taps it.
 */
export function catalogueWhere(_casinoOn?: boolean) {
  return { active: true, type: { notIn: ARCADE_GAMES_ENABLED ? CASINO_TYPES : [...CASINO_TYPES, 'ARCADE' as GameType] } };
}

export function gameHref(game: { slug: string; type: string }) {
  return game.type.startsWith('CASINO_') ? `/casino/${game.slug}` : `/games/${game.slug}`;
}

/** The real count of playable games for this visitor. */
export async function catalogueCount(casinoOn: boolean): Promise<number> {
  return prisma.game.count({ where: catalogueWhere(casinoOn) });
}
