/**
 * The names and the shape of the two balances, with nothing that touches the
 * database.
 *
 * Client components render these labels, so they live in their own module: the
 * balance module itself reads Prisma and the request log, and importing it from
 * a client component pulls server-only code into the browser bundle.
 */
export type Balances = { points: number; chips: number };

/** The points a member earns. */
export const POINTS = { ar: 'نقاط', en: 'Points', glyph: '★' } as const;

/** What a game stakes. Never converts to money. */
export const PLAY = { ar: 'نقاط ترفيهية', en: 'Play points' } as const;
