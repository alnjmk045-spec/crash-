/**
 * Original art for the casino lobby. The four square tiles are used on the
 * flagship card of each classic category; every other game keeps its
 * procedural SlugArt. Source PNGs live in art-source/casino/ (outside the
 * bundle); the served files are the optimised webp pair in public/art/casino/.
 */
export type TileKey =
  | 'roulette'
  | 'roulette-us'
  | 'slots'
  | 'cards'
  | 'dice'
  | 'crystal'
  | 'baccarat'
  | 'holdem'
  | 'keno'
  | 'olympus';

export type TileArt = { key: TileKey; src: string; src400: string; src800: string };

function tile(key: TileKey): TileArt {
  return {
    key,
    src: `/art/casino/tile-${key}-800.webp`,
    src400: `/art/casino/tile-${key}-400.webp`,
    src800: `/art/casino/tile-${key}-800.webp`
  };
}

export const TILE_ART: Record<string, TileArt> = {
  'european-roulette': tile('roulette'),
  'american-roulette': tile('roulette-us'),
  slots: tile('slots'),
  olympus: tile('olympus'),
  crystal: tile('crystal'),
  blackjack: tile('cards'),
  baccarat: tile('baccarat'),
  'texas-holdem': tile('holdem'),
  'sic-bo': tile('dice'),
  keno: tile('keno')
};

export const LOBBY_ART = {
  desktop: '/art/casino/lobby-hall-1024.webp',
  desktopLarge: '/art/casino/lobby-hall-1920.webp',
  mobile: '/art/casino/lobby-hall-mobile-780.webp'
};
