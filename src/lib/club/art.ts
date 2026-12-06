/**
 * Club lobby art. Nine original club tiles in public/art/club/ plus the
 * main-casino tiles the club reuses instead of keeping a copy. Each game gets
 * the optimised webp pair at the two widths the lobby card actually renders
 * (400 and 800), so no card downloads a 1254px master.
 *
 * A game with no tile here returns null and the lobby keeps whatever it showed
 * before, rather than pointing at a file that does not exist.
 */
export type ClubTileArt = { src400: string; src800: string };

const CLUB: Record<string, string> = {
  'dragon-tiger': 'dragontiger',
  crash: 'crash',
  mines: 'mines',
  wheel: 'wheel',
  limbo: 'limbo',
  tower: 'tower',
  'hi-lo': 'hilow',
  craps: 'craps',
  poker: 'poker',
  plinko: 'plinko'
};

const CASINO: Record<string, string> = {
  roulette: 'roulette',
  blackjack: 'cards',
  baccarat: 'baccarat',
  slots: 'slots',
  dice: 'dice',
  // sic-bo shares the dice tile for now: the dedicated cage tile does not
  // exist in the repo yet, and the main casino lobby has always shown sic-bo
  // with this same file. Swap the value here when the cage art lands.
  'sic-bo': 'dice'
};

export function clubTile(slug: string): ClubTileArt | null {
  const own = CLUB[slug];
  if (own) {
    return { src400: `/art/club/tile-${own}-400.webp`, src800: `/art/club/tile-${own}-800.webp` };
  }
  const shared = CASINO[slug];
  if (shared) {
    return { src400: `/art/casino/tile-${shared}-400.webp`, src800: `/art/casino/tile-${shared}-800.webp` };
  }
  return null;
}
