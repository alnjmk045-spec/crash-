/**
 * The club roulette table, in one place.
 *
 * Every cell the player can tap is in ROULETTE_CELLS, and each one carries the
 * exact bet type string the engine in lib/club/games.ts settles. The betting
 * cloth renders from this table, the play route validates against it, and the
 * test walks it, so a cell cannot drift from what the engine pays.
 *
 * There is deliberately no cell for a split, street, corner or line: the engine
 * has no payout logic for them, and a dead square on a betting table is worse
 * than a table with fewer squares.
 */
export type RouletteTone = 'zero' | 'red' | 'black' | 'outside';

export type RouletteCell = {
  /** Stable id, also used as the React key. */
  id: string;
  /** The exact string sent to the engine as params.betType. */
  betType: string;
  /** Present only for a straight-up bet. */
  number?: number;
  tone: RouletteTone;
  labelAr: string;
  labelEn: string;
};

export const ROULETTE_RED = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);

const numberCells: RouletteCell[] = Array.from({ length: 36 }, (_, i) => {
  const n = i + 1;
  return {
    id: `n${n}`,
    betType: 'number',
    number: n,
    tone: ROULETTE_RED.has(n) ? ('red' as const) : ('black' as const),
    labelAr: String(n),
    labelEn: String(n)
  };
});

export const ROULETTE_CELLS: RouletteCell[] = [
  { id: 'zero', betType: 'green', tone: 'zero', labelAr: 'صفر', labelEn: '0' },
  ...numberCells,
  { id: 'dozen1', betType: 'dozen1', tone: 'outside', labelAr: 'الثلث الأول', labelEn: '1st 12' },
  { id: 'dozen2', betType: 'dozen2', tone: 'outside', labelAr: 'الثلث الثاني', labelEn: '2nd 12' },
  { id: 'dozen3', betType: 'dozen3', tone: 'outside', labelAr: 'الثلث الثالث', labelEn: '3rd 12' },
  { id: 'low', betType: 'low', tone: 'outside', labelAr: '1-18', labelEn: '1-18' },
  { id: 'even', betType: 'even', tone: 'outside', labelAr: 'زوجي', labelEn: 'EVEN' },
  { id: 'red', betType: 'red', tone: 'red', labelAr: 'أحمر', labelEn: 'RED' },
  { id: 'black', betType: 'black', tone: 'black', labelAr: 'أسود', labelEn: 'BLACK' },
  { id: 'odd', betType: 'odd', tone: 'outside', labelAr: 'فردي', labelEn: 'ODD' },
  { id: 'high', betType: 'high', tone: 'outside', labelAr: '19-36', labelEn: '19-36' },
  { id: 'col1', betType: 'column1', tone: 'outside', labelAr: '2 إلى 1', labelEn: '2 to 1' },
  { id: 'col2', betType: 'column2', tone: 'outside', labelAr: '2 إلى 1', labelEn: '2 to 1' },
  { id: 'col3', betType: 'column3', tone: 'outside', labelAr: '2 إلى 1', labelEn: '2 to 1' }
];

/** The bet types the engine settles. Anything else is refused before a round. */
export const ROULETTE_BET_TYPES = new Set(ROULETTE_CELLS.map((c) => c.betType));

export type RouletteBet = { betType: string; number: number };

/**
 * Validates the roulette params a request carries. The engine treats an
 * unknown bet type as a losing bet instead of failing, so this gate is what
 * stops a typo from quietly eating a stake.
 */
export function parseRouletteBet(params: Record<string, unknown>): RouletteBet | null {
  const raw = params.betType;
  // Absent means the engine's own default; present but not a string is junk.
  if (raw !== undefined && typeof raw !== 'string') return null;
  const betType = typeof raw === 'string' ? raw : 'red';
  if (!ROULETTE_BET_TYPES.has(betType)) return null;
  if (betType === 'number') {
    const n = params.number;
    if (typeof n !== 'number' || !Number.isInteger(n) || n < 0 || n > 36) return null;
    return { betType, number: n };
  }
  return { betType, number: -1 };
}
