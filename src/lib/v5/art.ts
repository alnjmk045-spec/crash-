/**
 * Rendered art for the floor.
 *
 * Tiles and board backdrops are real renders (webp), not drawn shapes. The ten
 * games rebuilt this week have their own generated art; the older games reuse
 * the renders the club pages already shipped. Anything with no render falls
 * back to the drawn scene, so a missing file never leaves an empty tile.
 */

/** Games with generated tile + board art in /art/gen. */
const GENERATED = new Set([
  'keno',
  'dice',
  'coin-flip',
  'baccarat',
  'sic-bo',
  'andar-bahar',
  'teen-patti',
  'scratch-cards',
  'color-prediction',
  'aviator'
]);

/** Older games whose render already exists under /art/club. */
const CLUB_TILE: Record<string, string> = {
  crash: 'crash',
  plinko: 'plinko',
  mines: 'mines',
  limbo: 'limbo',
  'lucky-wheel': 'wheel',
  'dragon-tiger': 'dragontiger'
};

export function tileArt(slug: string): string | null {
  if (GENERATED.has(slug)) return `/art/gen/tile-${slug}.webp`;
  const club = CLUB_TILE[slug];
  return club ? `/art/club/tile-${club}-800.webp` : null;
}

export function boardArt(slug: string): string | null {
  return GENERATED.has(slug) ? `/art/gen/board-${slug}.webp` : null;
}

/**
 * The games that have a real stage, which is the only thing that earns a place
 * in the floor's rails. Everything else stays reachable at /v5/play.
 */
export const STAGED_SLUGS = [
  'aviator',
  'sic-bo',
  'keno',
  'baccarat',
  'dice',
  'coin-flip',
  'scratch-cards',
  'color-prediction'
] as const;

export const STAGED = new Set<string>(STAGED_SLUGS);
