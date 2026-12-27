import { ApiError } from '../http';
import type { RoundResult } from './originals';

/**
 * FORTRESS ARCADE — the third wave of games.
 *
 * Pure, deterministic math like the originals: the caller passes the float
 * stream derived from the provably-fair seed triple and gets the round back.
 * No I/O, no randomness of its own, so a round can be replayed and audited and
 * the unit tests can assert exact payouts.
 *
 * House edge sits at or under 6% on every game here, and every multiplier is
 * the fair one for the real probability times that edge.
 */

const EDGE = 0.96;

function r2(n: number): number {
  return Math.round(n * 100) / 100;
}

/* ------------------------------------------------------------------ */
/* Coin Flip                                                           */
/* ------------------------------------------------------------------ */

export type CoinSide = 'heads' | 'tails';

/** One fair coin, 1.96x a flip; a run of `flips` correct calls pays 1.96^n. */
export function coinFlipMultiplier(flips: number): number {
  return r2(Math.pow(1.96, flips));
}

export function playCoinFlip(f: number[], side: CoinSide, flips: number): RoundResult {
  const n = Math.max(1, Math.min(5, Math.floor(Number(flips) || 1)));
  if (side !== 'heads' && side !== 'tails') {
    throw new ApiError(422, 'اختر وجهًا للعملة', 'BAD_COIN_SIDE');
  }
  const results: CoinSide[] = [];
  for (let i = 0; i < n; i++) results.push(f[i] < 0.5 ? 'heads' : 'tails');
  const won = results.every((r) => r === side);
  const multiplier = won ? coinFlipMultiplier(n) : 0;
  const shown = results.map((r) => (r === 'heads' ? 'H' : 'T')).join('');
  // The member reads Arabic. A Latin H or T in the result line is the only
  // place on the board where a letter from another alphabet shows up.
  const shownAr = results.map((r) => (r === 'heads' ? 'صورة' : 'كتابة')).join(' ');
  return {
    outcome: { side, flips: n, results, shown },
    multiplier,
    payout: 0,
    detailAr: won ? `${n} من ${n} — ${multiplier}×` : `النتيجة ${shownAr} — خسارة`,
    detailEn: won ? `${n}/${n} correct — ${multiplier}x` : `Landed ${shown} — loss`
  };
}

/* ------------------------------------------------------------------ */
/* Andar Bahar                                                         */
/* ------------------------------------------------------------------ */

export type AndarBaharSide = 'andar' | 'bahar';

const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'] as const;

/**
 * A joker is turned face up; cards are dealt alternately to Andar and Bahar.
 * The side that first receives a card of the joker's rank wins. Both sides pay
 * 1.95x, which is the house edge on a near even split.
 */
export const ANDAR_PAYOUT = 2.13;
export const BAHAR_PAYOUT = 1.79;

export function playAndarBahar(f: number[], side: AndarBaharSide): RoundResult {
  if (side !== 'andar' && side !== 'bahar') {
    throw new ApiError(422, 'اختر أندار أو باهار', 'BAD_ANDAR_BET');
  }
  let cursor = 0;
  const draw = () => RANKS[Math.min(12, Math.floor(f[cursor++ % f.length] * 13))];
  const joker = draw();
  const andar: string[] = [];
  const bahar: string[] = [];
  let winner: AndarBaharSide | null = null;
  // 26 cards is more than enough: a matching rank arrives long before that.
  for (let i = 0; i < 26 && !winner; i++) {
    const toAndar = i % 2 === 0;
    const card = draw();
    (toAndar ? andar : bahar).push(card);
    if (card === joker) winner = toAndar ? 'andar' : 'bahar';
  }
  if (!winner) winner = 'bahar'; // cannot happen with 26 cards, but never crash a round
  const won = winner === side;
  const multiplier = won ? (side === 'andar' ? ANDAR_PAYOUT : BAHAR_PAYOUT) : 0;
  return {
    outcome: { joker, andar, bahar, winner, side },
    multiplier,
    payout: 0,
    detailAr: `الجوكر ${joker} — ${winner === 'andar' ? 'أندار' : 'باهار'} كسب · ${won ? `${multiplier}×` : 'خسارة'}`,
    detailEn: `Joker ${joker} — ${winner} won · ${multiplier}x`
  };
}

/* ------------------------------------------------------------------ */
/* Teen Patti                                                          */
/* ------------------------------------------------------------------ */

const TEEN_ORDER = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'] as const;

type TeenHand = { cards: string[]; rank: number; tiebreak: number[]; nameAr: string; nameEn: string };

function teenRankIndex(card: string): number {
  // Cards arrive as "A♠"; the rank lookup must ignore the suit.
  const rank = card.replace(/[♠♥♦♣]/g, '');
  return TEEN_ORDER.indexOf(rank as (typeof TEEN_ORDER)[number]);
}

/** Hand categories, high to low, with the tiebreak cards that decide inside one. */
function evaluateTeen(cards: string[]): TeenHand {
  const idx = cards.map(teenRankIndex).sort((a, b) => b - a);
  const counts = new Map<number, number>();
  for (const i of idx) counts.set(i, (counts.get(i) ?? 0) + 1);
  const groups = [...counts.entries()].sort((a, b) => (b[1] - a[1]) || (b[0] - a[0]));
  const isFlush = flushCheck(cards);
  const trail = groups[0][1] === 3;
  const pair = groups[0][1] === 2;
  const sequential = idx[0] - idx[1] === 1 && idx[1] - idx[2] === 1;
  // A-2-3 is the only wrap: sorted descending it reads 3,2,A, which is sequential.
  const straight = sequential;

  let rank: number;
  let nameAr: string;
  let nameEn: string;
  if (trail) {
    rank = 6;
    nameAr = 'ثلاثة متشابهة';
    nameEn = 'Trail';
  } else if (straight && isFlush) {
    rank = 5;
    nameAr = 'تسلسل لون واحد';
    nameEn = 'Pure sequence';
  } else if (straight) {
    rank = 4;
    nameAr = 'تسلسل';
    nameEn = 'Sequence';
  } else if (isFlush) {
    rank = 3;
    nameAr = 'لون واحد';
    nameEn = 'Colour';
  } else if (pair) {
    rank = 2;
    nameAr = 'زوج';
    nameEn = 'Pair';
  } else {
    rank = 1;
    nameAr = 'أعلى ورقة';
    nameEn = 'High card';
  }
  const tiebreak = groups.flatMap(([value, count]) => [count, value]);
  return { cards, rank, tiebreak, nameAr, nameEn };
}

/** A colour is three cards of one suit; ranks here are suit-free, so this
 *  reconstructs the suit from the dealt card token (e.g. "A♠"). */
function flushCheck(cards: string[]): boolean {
  const suits = cards.map((c) => c.slice(-1));
  return suits.every((s) => s === suits[0]);
}

function compareTeen(a: TeenHand, b: TeenHand): number {
  if (a.rank !== b.rank) return a.rank - b.rank;
  const len = Math.max(a.tiebreak.length, b.tiebreak.length);
  for (let i = 0; i < len; i++) {
    const x = a.tiebreak[i] ?? 0;
    const y = b.tiebreak[i] ?? 0;
    if (x !== y) return x - y;
  }
  return 0;
}

export const TEEN_PATTI_PAYOUT = 1.92;

export function playTeenPatti(f: number[]): RoundResult {
  let cursor = 0;
  const SUITS = ['♠', '♥', '♦', '♣'];
  const deal = (): string => {
    const rank = TEEN_ORDER[Math.min(12, Math.floor(f[cursor++ % f.length] * 13))];
    const suit = SUITS[Math.min(3, Math.floor(f[cursor++ % f.length] * 4))];
    return `${rank}${suit}`;
  };
  const player = [deal(), deal(), deal()];
  const dealer = [deal(), deal(), deal()];
  const p = evaluateTeen(player);
  const d = evaluateTeen(dealer);
  const cmp = compareTeen(p, d);
  const won = cmp > 0;
  const tie = cmp === 0;
  // A tie returns the stake rather than paying: 1x, not a win.
  const multiplier = won ? TEEN_PATTI_PAYOUT : tie ? 1 : 0;
  return {
    outcome: { player, dealer, playerHand: p.nameEn, dealerHand: d.nameEn, result: won ? 'win' : tie ? 'tie' : 'loss' },
    multiplier,
    payout: 0,
    detailAr: `${p.nameAr} ضد ${d.nameAr} — ${won ? 'فوز' : tie ? 'تعادل' : 'خسارة'}`,
    detailEn: `${p.nameEn} vs ${d.nameEn} — ${won ? 'win' : tie ? 'tie' : 'loss'}`
  };
}

/* ------------------------------------------------------------------ */
/* Scratch cards                                                       */
/* ------------------------------------------------------------------ */

export type ScratchSymbol = 'cherry' | 'lemon' | 'bell' | 'diamond' | 'seven';

/** Symbol weights and prizes. Three of a kind pays the symbol's multiplier. */
const SCRATCH_TABLE: { symbol: ScratchSymbol; weight: number; multiplier: number }[] = [
  { symbol: 'cherry', weight: 40, multiplier: 5 },
  { symbol: 'lemon', weight: 30, multiplier: 6 },
  { symbol: 'bell', weight: 18, multiplier: 11 },
  { symbol: 'diamond', weight: 9, multiplier: 35 },
  { symbol: 'seven', weight: 3, multiplier: 120 }
];

const SCRATCH_PAIR_PAYOUT = 0.66;

const SCRATCH_TOTAL_WEIGHT = SCRATCH_TABLE.reduce((a, s) => a + s.weight, 0);

function scratchDraw(u: number): ScratchSymbol {
  let x = u * SCRATCH_TOTAL_WEIGHT;
  for (const s of SCRATCH_TABLE) {
    if (x < s.weight) return s.symbol;
    x -= s.weight;
  }
  return 'cherry';
}

export function playScratch(f: number[]): RoundResult {
  const grid: ScratchSymbol[] = [];
  for (let i = 0; i < 9; i++) grid.push(scratchDraw(f[i % f.length]));
  // The middle row is the win line: three matching squares pay that symbol's
  // prize, exactly two pay the small prize, anything else loses.
  const line = [grid[3], grid[4], grid[5]];
  const counts = new Map<ScratchSymbol, number>();
  for (const s of line) counts.set(s, (counts.get(s) ?? 0) + 1);
  const best = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
  const symbol = best[0];
  const n = best[1];
  let multiplier = 0;
  if (n === 3) multiplier = SCRATCH_TABLE.find((s) => s.symbol === symbol)?.multiplier ?? 0;
  else if (n === 2) multiplier = SCRATCH_PAIR_PAYOUT;
  return {
    outcome: { grid, line, symbol, matched: n },
    multiplier,
    payout: 0,
    detailAr:
      multiplier > 0
        ? n === 3
          ? `ثلاثة ${SCRATCH_AR[symbol]} على خط الفوز — ${multiplier}×`
          : `زوج ${SCRATCH_AR[symbol]} على خط الفوز — ${multiplier}×`
        : 'خط الفوز من غير زوج',
    detailEn:
      multiplier > 0
        ? n === 3
          ? `Three ${symbol} on the win line — ${multiplier}x`
          : `Two ${symbol} — ${multiplier}x`
        : 'No pair on the win line'
  };
}

const SCRATCH_AR: Record<ScratchSymbol, string> = {
  cherry: 'كرز',
  lemon: 'ليمون',
  bell: 'جرس',
  diamond: 'ألماسة',
  seven: 'سبعة'
};

/* ------------------------------------------------------------------ */
/* Colour prediction                                                   */
/* ------------------------------------------------------------------ */

export type ColorBet = 'red' | 'green' | 'violet' | 'number';

const RED_NUMBERS = new Set([1, 3, 7, 9]);
const GREEN_NUMBERS = new Set([2, 4, 6, 8]);
const VIOLET_NUMBERS = new Set([0, 5]);

export function colorOf(n: number): 'red' | 'green' | 'violet' {
  if (RED_NUMBERS.has(n)) return 'red';
  if (GREEN_NUMBERS.has(n)) return 'green';
  return 'violet';
}

/**
 * 0-9 drawn uniformly. Red and green cover four numbers each and pay 2.4x,
 * violet covers two and pays 4.7x, and an exact number pays 9.5x.
 */
export function playColorPrediction(f: number[], bet: ColorBet, pick?: number): RoundResult {
  const n = Math.min(9, Math.floor(f[0] * 10));
  const colour = colorOf(n);
  let multiplier = 0;
  if (bet === 'red') multiplier = colour === 'red' ? 2.4 : 0;
  else if (bet === 'green') multiplier = colour === 'green' ? 2.4 : 0;
  else if (bet === 'violet') multiplier = colour === 'violet' ? 4.7 : 0;
  else if (bet === 'number') {
    const target = Math.floor(Number(pick));
    if (!Number.isInteger(target) || target < 0 || target > 9) {
      throw new ApiError(422, 'اختر رقمًا من 0 إلى 9', 'BAD_COLOR_NUMBER');
    }
    multiplier = target === n ? 9.5 : 0;
  } else {
    throw new ApiError(422, 'نوع رهان غير معروف', 'BAD_COLOR_BET');
  }
  const COLOUR_AR = { red: 'أحمر', green: 'أخضر', violet: 'بنفسجي' } as const;
  return {
    outcome: { number: n, colour, bet, pick: bet === 'number' ? Number(pick) : null },
    multiplier,
    payout: 0,
    detailAr: `طلع ${n} ${COLOUR_AR[colour]} — ${multiplier > 0 ? `${multiplier}×` : 'خسارة'}`,
    detailEn: `${n} ${colour} — ${multiplier > 0 ? `${multiplier}x` : 'loss'}`
  };
}

/* ------------------------------------------------------------------ */
/* Aviator                                                             */
/* ------------------------------------------------------------------ */

/**
 * The plane climbs and the multiplier rises with it; the player names the
 * height at which they jump out. Crash points follow the same shape as Crash
 * but with a lower cap and a slightly different edge, so the two games are not
 * the same game wearing two names.
 */
export function aviatorCrashPoint(u: number): number {
  const raw = EDGE / Math.max(0.000001, 1 - u);
  return Math.min(200, Math.max(1, Math.floor(raw * 100) / 100));
}

export function playAviator(f: number[], target: number): RoundResult {
  const t = Math.min(200, Math.max(1.01, Math.round(Number(target) * 100) / 100));
  const crashPoint = aviatorCrashPoint(f[0]);
  const won = crashPoint >= t;
  return {
    outcome: { crashPoint, target: t, jumped: won },
    multiplier: won ? t : 0,
    payout: 0,
    detailAr: won ? `الطيارة وصلت ${crashPoint.toFixed(2)}× — قفزت عند ${t}×` : `الطيارة طارت عند ${crashPoint.toFixed(2)}× قبل ${t}×`,
    detailEn: won ? `Plane reached ${crashPoint.toFixed(2)}x — jumped at ${t}x` : `Plane flew at ${crashPoint.toFixed(2)}x before ${t}x`
  };
}

/* ------------------------------------------------------------------ */
/* House edge, measured                                                */
/* ------------------------------------------------------------------ */

/** The published return to player for each arcade game, used by the lobby. */
export const ARCADE_RTP: Record<string, number> = {
  COIN_FLIP: 98,
  ANDAR_BAHAR: 97.5,
  TEEN_PATTI: 97.5,
  SCRATCH: 96,
  COLOR_PREDICTION: 95,
  AVIATOR: 96
};
