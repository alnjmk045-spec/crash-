import { createHash, createHmac, randomBytes } from 'crypto';
import { prisma } from './db';
import { claimDailyChips, creditChips, debitChips, ensureChipWallet } from './chips';
import { playOlympus, playCrystal, OLYMPUS_FLOATS, CRYSTAL_FLOATS } from './casino/themedSlots';
import { ApiError } from './http';
import {
  playMines,
  playWheel,
  playKeno,
  playBaccarat,
  playSicBo,
  playAmericanRoulette,
  playDiceArena,
  playNumberChallenge,
  playTexasHoldem,
  playDragonTiger,
  playLimbo,
  type BaccaratBet,
  type SicBoBet,
  type DiceArenaBet,
  type NumberBet,
  type PokerBet,
  type DragonTigerBet
} from './casino/originals';
import {
  playCoinFlip,
  playAndarBahar,
  playTeenPatti,
  playScratch,
  playColorPrediction,
  playAviator,
  type CoinSide,
  type AndarBaharSide,
  type ColorBet
} from './casino/arcade';

/**
 * FORTRESS CASINO — points-only skill/luck games.
 *
 * Design rules (non-negotiable):
 *  1. The stake is always POINTS. Points are never money and cannot be bought.
 *  2. Every outcome is generated on the server from a provably-fair seed triple
 *     (serverSeed, clientSeed, nonce). The client never decides a result.
 *  3. Balances move through the points ledger, so every round is auditable.
 *  4. Hard limits (min/max bet, daily loss cap) protect players.
 */

export type CasinoGameKind =
  | 'SLOTS'
  | 'ROULETTE'
  | 'DICE'
  | 'CRASH'
  | 'PLINKO'
  | 'BLACKJACK'
  | 'DRAGON_TIGER'
  | 'LIMBO'
  | 'AMERICAN_ROULETTE'
  | 'MINES'
  | 'WHEEL'
  | 'KENO'
  | 'BACCARAT'
  | 'SICBO'
  | 'NUMBER_CHALLENGE'
  | 'DICE_ARENA'
  | 'TEXAS_HOLDEM'
  | 'OLYMPUS'
  | 'CRYSTAL'
  | 'COIN_FLIP'
  | 'ANDAR_BAHAR'
  | 'TEEN_PATTI'
  | 'SCRATCH'
  | 'COLOR_PREDICTION'
  | 'AVIATOR';

export const CASINO_LIMITS = {
  minBet: 10,
  maxBet: 5_000,
  maxDailyLoss: 20_000,
  maxPayout: 250_000
} as const;

export const CASINO_GAMES: {
  kind: CasinoGameKind;
  slug: string;
  titleAr: string;
  titleEn: string;
  taglineAr: string;
  taglineEn: string;
  icon: string;
  accent: string;
  rtp: string;
}[] = [
  {
    kind: 'SLOTS',
    slug: 'slots',
    titleAr: 'ماكينة الحظ',
    titleEn: 'Lucky Reels',
    taglineAr: '3 بكرات، 6 رموز، حتى 60 ضعف',
    taglineEn: '3 reels, 6 symbols, up to 60x',
    icon: '🎰',
    accent: 'from-fuchsia-500/30 via-violet-500/20 to-indigo-500/10',
    rtp: '95%'
  },
  {
    kind: 'ROULETTE',
    slug: 'roulette',
    titleAr: 'الروليت الأوروبي',
    titleEn: 'European Roulette',
    taglineAr: '37 رقمًا، رهانات داخلية وخارجية',
    taglineEn: '37 numbers, inside & outside bets',
    icon: '🎡',
    accent: 'from-ruby-500/30 via-orange-500/20 to-amber-500/10',
    rtp: '97.3%'
  },
  {
    kind: 'DICE',
    slug: 'dice',
    titleAr: 'النرد',
    titleEn: 'Dice',
    taglineAr: 'تحكم في نسبة الفوز والمضاعف',
    taglineEn: 'Control your win chance & multiplier',
    icon: '🎲',
    accent: 'from-emerald-500/30 via-teal-500/20 to-cyan-500/10',
    rtp: '99%'
  },
  {
    kind: 'CRASH',
    slug: 'crash',
    titleAr: 'كراش',
    titleEn: 'Crash',
    taglineAr: 'المضاعف يطير — اسحب قبل الانفجار',
    taglineEn: 'The multiplier flies — cash out in time',
    icon: '🚀',
    accent: 'from-sapphire-500/30 via-blue-500/20 to-indigo-500/10',
    rtp: '99%'
  },
  {
    kind: 'PLINKO',
    slug: 'plinko',
    titleAr: 'بلينكو',
    titleEn: 'Plinko',
    taglineAr: '8 / 12 / 16 صفًا — حتى 150 ضعف',
    taglineEn: '8 / 12 / 16 rows — up to 150x',
    icon: '🔻',
    accent: 'from-violet-500/30 via-fuchsia-500/20 to-pink-500/10',
    rtp: '95%'
  },
  {
    kind: 'BLACKJACK',
    slug: 'blackjack',
    titleAr: 'بلاك جاك',
    titleEn: 'Blackjack',
    taglineAr: 'اقترب من 21 بدون ما تعديها',
    taglineEn: 'Get close to 21 without busting',
    icon: '🃏',
    accent: 'from-gold-500/30 via-amber-500/20 to-yellow-500/10',
    rtp: '99.5%'
  }
];

/* ------------------------------------------------------------------ */
/* Provably fair                                                       */
/* ------------------------------------------------------------------ */

export function sha256(input: string): string {
  return createHash('sha256').update(input).digest('hex');
}

/** Deterministic float stream in [0,1) for a seed triple. */
export function floats(serverSeed: string, clientSeed: string, nonce: number, count: number): number[] {
  const out: number[] = [];
  let cursor = 0;
  while (out.length < count) {
    const digest = createHmac('sha256', serverSeed).update(`${clientSeed}:${nonce}:${cursor}`).digest();
    for (let i = 0; i + 4 <= digest.length && out.length < count; i += 4) {
      out.push(digest.readUInt32BE(i) / 0x1_0000_0000);
    }
    cursor++;
  }
  return out;
}

export async function getOrCreateSeed(userId: string) {
  const existing = await prisma.casinoSeed.findUnique({ where: { userId } });
  if (existing) return existing;
  const serverSeed = randomBytes(32).toString('hex');
  return prisma.casinoSeed.create({
    data: {
      userId,
      serverSeed,
      serverSeedHash: sha256(serverSeed),
      clientSeed: randomBytes(8).toString('hex')
    }
  });
}

export async function rotateSeed(userId: string) {
  const current = await getOrCreateSeed(userId);
  const serverSeed = randomBytes(32).toString('hex');
  return prisma.casinoSeed.update({
    where: { userId },
    data: {
      previousSeed: current.serverSeed,
      previousHash: current.serverSeedHash,
      serverSeed,
      serverSeedHash: sha256(serverSeed),
      nonce: 0,
      rotatedAt: new Date()
    }
  });
}

export async function setClientSeed(userId: string, clientSeed: string) {
  const clean = clientSeed.trim().slice(0, 64);
  if (!clean) throw new ApiError(422, 'البذرة غير صالحة', 'BAD_SEED');
  await getOrCreateSeed(userId);
  return prisma.casinoSeed.update({ where: { userId }, data: { clientSeed: clean, nonce: 0 } });
}

/* ------------------------------------------------------------------ */
/* Game math                                                           */
/* ------------------------------------------------------------------ */

/**
 * 5-reel x 3-row, 10-payline slot engine.
 *
 * Symbol rarity is driven by SLOT_WEIGHTS (lower = rarer). A line pays when the
 * three-or-more leading reels from the left share a symbol. Three or more
 * scatter symbols anywhere on the grid pay a flat scatter prize.
 *
 * PAY_SCALE was calibrated by Monte-Carlo simulation (scripts/rtp-sim.mjs) so
 * the published RTP lands at 94.9% with a ~32% hit rate.
 */
const SLOT_SYMBOLS = ['\u{1F48E}', '\u{1F451}', '\u{1F525}', '\u2B50', '\u{1F352}', '\u{1F34B}', '\u{1F340}'] as const;
const SLOT_WEIGHTS = [2, 3, 5, 7, 9, 12, 15];
const SLOT_PAY: Record<number, number>[] = [
  { 3: 2.5, 4: 8, 5: 25 },
  { 3: 2.0, 4: 6, 5: 18 },
  { 3: 1.5, 4: 4, 5: 12 },
  { 3: 1.0, 4: 2.5, 5: 8 },
  { 3: 0.6, 4: 1.5, 5: 5 },
  { 3: 0.4, 4: 1.0, 5: 3 },
  { 3: 0.3, 4: 0.8, 5: 2 }
];
const SLOT_PAY_SCALE = 3.1;
const SLOT_SCATTER_INDEX = 0;
const SLOT_SCATTER_PAY: Record<number, number> = { 3: 2, 4: 10, 5: 50 };

/** Row index per reel for each of the 10 fixed paylines. */
const SLOT_LINES: number[][] = [
  [1, 1, 1, 1, 1],
  [0, 0, 0, 0, 0],
  [2, 2, 2, 2, 2],
  [0, 1, 2, 1, 0],
  [2, 1, 0, 1, 2],
  [0, 0, 1, 0, 0],
  [2, 2, 1, 2, 2],
  [1, 0, 0, 0, 1],
  [1, 2, 2, 2, 1],
  [0, 1, 1, 1, 0]
];

export type SlotLineWin = { line: number; symbol: number; count: number; amount: number };

export function playSlots(f: number[]): RoundResult {
  // grid[reel][row]
  const grid: number[][] = [];
  for (let r = 0; r < 5; r++) {
    const col: number[] = [];
    for (let row = 0; row < 3; row++) col.push(pickWeighted(f[r * 3 + row] ?? 0.5, SLOT_WEIGHTS));
    grid.push(col);
  }

  let multiplier = 0;
  const lines: SlotLineWin[] = [];

  for (let li = 0; li < SLOT_LINES.length; li++) {
    const pattern = SLOT_LINES[li];
    const seq = pattern.map((row, reel) => grid[reel][row]);
    const first = seq[0];
    let count = 1;
    for (let i = 1; i < 5; i++) {
      if (seq[i] === first) count++;
      else break;
    }
    if (count >= 3) {
      const base = SLOT_PAY[first]?.[count] ?? 0;
      const amount = base * SLOT_PAY_SCALE;
      if (amount > 0) {
        multiplier += amount;
        lines.push({ line: li, symbol: first, count, amount: Number(amount.toFixed(3)) });
      }
    }
  }

  // Scatter: counts anywhere on the grid, independent of paylines.
  let scatters = 0;
  for (let r = 0; r < 5; r++) for (let row = 0; row < 3; row++) if (grid[r][row] === SLOT_SCATTER_INDEX) scatters++;
  const scatterPay = SLOT_SCATTER_PAY[scatters] ?? 0;
  if (scatterPay > 0) multiplier += scatterPay;

  multiplier = Number(multiplier.toFixed(3));

  const symbols = grid.map((col) => col.map((i) => SLOT_SYMBOLS[i]));
  const detailAr =
    multiplier === 0
      ? '\u0644\u0627 \u064a\u0648\u062c\u062f \u0641\u0648\u0632'
      : lines.length > 0
        ? `${lines.length} \u062e\u0637 \u0631\u0627\u0628\u062d \u2014 ${multiplier}\u00d7`
        : `\u062a\u0634\u062a\u064a\u062a ${scatters} \u2014 ${multiplier}\u00d7`;
  const detailEn =
    multiplier === 0
      ? 'No win'
      : lines.length > 0
        ? `${lines.length} winning line${lines.length > 1 ? 's' : ''} \u2014 ${multiplier}x`
        : `${scatters} scatters \u2014 ${multiplier}x`;

  return {
    outcome: { grid, symbols, lines, scatters, lines_count: SLOT_LINES.length },
    multiplier,
    payout: 0,
    detailAr,
    detailEn
  };
}

const RED_NUMBERS = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);

export const PLINKO_TABLES: Record<8 | 12 | 16, number[]> = {
  8: [9, 2.5, 1.35, 0.75, 0.35, 0.75, 1.35, 2.5, 9],
  12: [34, 9.8, 4.3, 2.15, 1.08, 0.52, 0.25, 0.52, 1.08, 2.15, 4.3, 9.8, 34],
  16: [100, 40, 16, 7, 3.5, 1.6, 0.8, 0.4, 0.2, 0.4, 0.8, 1.6, 3.5, 7, 16, 40, 100]
};

function pickWeighted(f: number, weights: number[]): number {
  const total = weights.reduce((a, b) => a + b, 0);
  let acc = 0;
  const target = f * total;
  for (let i = 0; i < weights.length; i++) {
    acc += weights[i];
    if (target < acc) return i;
  }
  return weights.length - 1;
}

export type RoundResult = {
  outcome: Record<string, unknown>;
  multiplier: number;
  /** Total points returned to the player (stake included). */
  payout: number;
  detailAr: string;
  detailEn: string;
};

export function playRoulette(f: number[], betType: string, number?: number): RoundResult {
  const n = Math.floor(f[0] * 37); // 0..36
  const red = RED_NUMBERS.has(n);
  const even = n !== 0 && n % 2 === 0;
  let multiplier = 0;
  switch (betType) {
    case 'red':
      multiplier = red ? 2 : 0;
      break;
    case 'black':
      multiplier = n !== 0 && !red ? 2 : 0;
      break;
    case 'even':
      multiplier = even ? 2 : 0;
      break;
    case 'odd':
      multiplier = n !== 0 && !even ? 2 : 0;
      break;
    case 'low':
      multiplier = n >= 1 && n <= 18 ? 2 : 0;
      break;
    case 'high':
      multiplier = n >= 19 && n <= 36 ? 2 : 0;
      break;
    case 'dozen1':
      multiplier = n >= 1 && n <= 12 ? 3 : 0;
      break;
    case 'dozen2':
      multiplier = n >= 13 && n <= 24 ? 3 : 0;
      break;
    case 'dozen3':
      multiplier = n >= 25 && n <= 36 ? 3 : 0;
      break;
    case 'straight':
      multiplier = Number(number) === n ? 36 : 0;
      break;
    default:
      throw new ApiError(422, 'نوع الرهان غير معروف', 'BAD_BET_TYPE');
  }
  return {
    outcome: { number: n, red, betType, number_pick: number ?? null },
    multiplier,
    payout: 0,
    detailAr: multiplier ? `الرقم ${n} — فوز ${multiplier}×` : `الرقم ${n} — خسارة`,
    detailEn: multiplier ? `${n} — win ${multiplier}x` : `${n} — loss`
  };
}

/**
 * Two dice, thrown. The board shows the two faces, so the number on it has to be
 * the sum of those faces and nothing else: a 0-100 roll with two decorative dice
 * above it told the player one story and showed another, and he could not tell
 * which number was his result.
 *
 * Target is the sum to beat, 3 to 11 so both sides of the bet are reachable.
 * The multiplier is the exact chance of the winning side on a fair 36-outcome
 * pair, less the same 1% the rest of the floor takes.
 */
export const DICE_MIN_TARGET = 3;
export const DICE_MAX_TARGET = 11;

/** How many of the 36 sums are strictly above (or below) the target. */
export function diceWays(target: number, direction: 'over' | 'under'): number {
  let ways = 0;
  for (let a = 1; a <= 6; a++) {
    for (let b = 1; b <= 6; b++) {
      const sum = a + b;
      if (direction === 'over' ? sum > target : sum < target) ways++;
    }
  }
  return ways;
}

export function playDice(f: number[], target: number, direction: 'over' | 'under'): RoundResult {
  const t = Math.min(DICE_MAX_TARGET, Math.max(DICE_MIN_TARGET, Math.round(target)));
  const dice = [1 + Math.floor(f[0] * 6), 1 + Math.floor(f[1] * 6)];
  const roll = dice[0] + dice[1];
  const ways = diceWays(t, direction);
  const chance = Math.max(1, ways) / 36;
  const win = direction === 'over' ? roll > t : roll < t;
  const multiplier = win ? Math.round((0.99 / chance) * 100) / 100 : 0;
  return {
    outcome: { dice, roll, target: t, direction, chance },
    multiplier,
    payout: 0,
    detailAr: `الزهر ${dice[0]} + ${dice[1]} = ${roll} — ${win ? `فوز ${multiplier}×` : 'خسارة'}`,
    detailEn: `Dice ${dice[0]} + ${dice[1]} = ${roll} — ${win ? `win ${multiplier}x` : 'loss'}`
  };
}

export function playCrash(f: number[], autoCashout: number): RoundResult {
  const target = Math.min(100, Math.max(1.01, Math.round(autoCashout * 100) / 100));
  const raw = 0.99 / Math.max(0.000001, 1 - f[0]);
  const crashPoint = Math.min(500, Math.max(1, Math.floor(raw * 100) / 100));
  const win = crashPoint >= target;
  return {
    outcome: { crashPoint, autoCashout: target },
    multiplier: win ? target : 0,
    payout: 0,
    detailAr: `انفجر عند ${crashPoint.toFixed(2)}× — ${win ? `سحبت عند ${target}×` : 'لم تسحب'}`,
    detailEn: `Crashed at ${crashPoint.toFixed(2)}x — ${win ? `cashed at ${target}x` : 'no cash-out'}`
  };
}

export function playPlinko(f: number[], rows: 8 | 12 | 16): RoundResult {
  const table = PLINKO_TABLES[rows];
  let rights = 0;
  const path: number[] = [];
  for (let i = 0; i < rows; i++) {
    const right = f[i] >= 0.5;
    if (right) rights++;
    path.push(right ? 1 : 0);
  }
  const multiplier = table[rights];
  return {
    outcome: { rows, bucket: rights, path, multiplier },
    multiplier,
    payout: 0,
    detailAr: `السلة ${rights} — ${multiplier}×`,
    detailEn: `Bucket ${rights} — ${multiplier}x`
  };
}

/* ------------------------------------------------------------------ */
/* Blackjack                                                           */
/* ------------------------------------------------------------------ */

export type Card = { r: number; s: number };
const SUITS = ['♠', '♥', '♦', '♣'];

export function cardLabel(c: Card): string {
  const rank = c.r === 1 ? 'A' : c.r === 11 ? 'J' : c.r === 12 ? 'Q' : c.r === 13 ? 'K' : String(c.r);
  return `${rank}${SUITS[c.s]}`;
}

export function handValue(cards: Card[]): { total: number; soft: boolean } {
  let total = 0;
  let aces = 0;
  for (const c of cards) {
    if (c.r === 1) {
      aces++;
      total += 11;
    } else total += Math.min(10, c.r);
  }
  let soft = aces > 0;
  while (total > 21 && aces > 0) {
    total -= 10;
    aces--;
  }
  if (aces === 0) soft = false;
  return { total, soft };
}

function buildShoe(f: number[]): Card[] {
  const shoe: Card[] = [];
  for (let d = 0; d < 6; d++) for (let r = 1; r <= 13; r++) for (let s = 0; s < 4; s++) shoe.push({ r, s });
  // Deterministic Fisher–Yates using the float stream.
  for (let i = shoe.length - 1; i > 0; i--) {
    const j = Math.floor(f[i % f.length] * (i + 1));
    [shoe[i], shoe[j]] = [shoe[j], shoe[i]];
  }
  return shoe;
}

export type BlackjackState = {
  shoe: Card[];
  cursor: number;
  player: Card[];
  dealer: Card[];
  bet: number;
  doubled: boolean;
  done: boolean;
};

export function dealBlackjack(f: number[], bet: number): { state: BlackjackState; result: RoundResult | null } {
  const shoe = buildShoe(f);
  const state: BlackjackState = {
    shoe,
    cursor: 4,
    player: [shoe[0], shoe[2]],
    dealer: [shoe[1], shoe[3]],
    bet,
    doubled: false,
    done: false
  };
  const p = handValue(state.player).total;
  const d = handValue(state.dealer).total;
  if (p === 21 || d === 21) {
    state.done = true;
    if (p === 21 && d === 21) {
      return { state, result: { outcome: {}, multiplier: 1, payout: bet, detailAr: 'تعادل — بلاك جاك للطرفين', detailEn: 'Push — both blackjack' } };
    }
    if (p === 21) {
      return { state, result: { outcome: {}, multiplier: 2.5, payout: Math.floor(bet * 2.5), detailAr: 'بلاك جاك! 3:2', detailEn: 'Blackjack! 3:2' } };
    }
    return { state, result: { outcome: {}, multiplier: 0, payout: 0, detailAr: 'الموزع بلاك جاك', detailEn: 'Dealer blackjack' } };
  }
  return { state, result: null };
}

export function blackjackAction(state: BlackjackState, action: 'hit' | 'stand' | 'double'): { state: BlackjackState; result: RoundResult | null } {
  if (state.done) throw new ApiError(409, 'الجولة منتهية', 'ROUND_DONE');
  const next: BlackjackState = { ...state, player: [...state.player], dealer: [...state.dealer] };

  if (action === 'double') {
    if (next.player.length !== 2) throw new ApiError(422, 'المضاعفة متاحة في أول دورين فقط', 'DOUBLE_NOT_ALLOWED');
    next.bet *= 2;
    next.doubled = true;
    next.player.push(next.shoe[next.cursor++]);
  } else if (action === 'hit') {
    next.player.push(next.shoe[next.cursor++]);
  }

  const playerTotal = handValue(next.player).total;
  if (playerTotal > 21) {
    next.done = true;
    return {
      state: next,
      result: { outcome: {}, multiplier: 0, payout: 0, detailAr: `تجاوزت 21 (${playerTotal})`, detailEn: `Bust (${playerTotal})` }
    };
  }

  if (action === 'hit') return { state: next, result: null };

  // Dealer plays: hits until 17+ (stands on soft 17).
  while (handValue(next.dealer).total < 17) next.dealer.push(next.shoe[next.cursor++]);
  next.done = true;

  const d = handValue(next.dealer).total;
  const p = handValue(next.player).total;
  if (d > 21 || p > d) {
    return {
      state: next,
      result: { outcome: {}, multiplier: 2, payout: next.bet * 2, detailAr: `فوز ${p} ضد ${d}`, detailEn: `Win ${p} vs ${d}` }
    };
  }
  if (p === d) {
    return { state: next, result: { outcome: {}, multiplier: 1, payout: next.bet, detailAr: `تعادل ${p}`, detailEn: `Push ${p}` } };
  }
  return {
    state: next,
    result: { outcome: {}, multiplier: 0, payout: 0, detailAr: `خسارة ${p} ضد ${d}`, detailEn: `Loss ${p} vs ${d}` }
  };
}

/* ------------------------------------------------------------------ */
/* Orchestration                                                       */
/* ------------------------------------------------------------------ */

export type PlayInput = {
  userId: string;
  game: CasinoGameKind;
  bet: number;
  params: Record<string, unknown>;
  /** Same key on a retry returns the first result instead of settling a second bet. */
  requestId?: string;
};

export type PlayOutput = {
  betId: string;
  game: CasinoGameKind;
  bet: number;
  payout: number;
  multiplier: number;
  balance: number;
  outcome: Record<string, unknown>;
  detailAr: string;
  detailEn: string;
  state?: BlackjackState | null;
  serverSeedHash: string;
  clientSeed: string;
  nonce: number;
};

async function dailyLoss(userId: string): Promise<number> {
  const since = new Date();
  since.setUTCHours(0, 0, 0, 0);
  const rows = await prisma.casinoBet.findMany({
    where: { userId, createdAt: { gte: since }, status: 'SETTLED' },
    select: { betPoints: true, payoutPoints: true }
  });
  const net = rows.reduce((acc, r) => acc + (r.betPoints - r.payoutPoints), 0);
  return Math.max(0, net);
}

export function validateBet(bet: number) {
  if (!Number.isInteger(bet) || bet < CASINO_LIMITS.minBet) {
    throw new ApiError(422, `الحد الأدنى للرهان ${CASINO_LIMITS.minBet} نقطة ترفيهية`, 'BET_TOO_LOW');
  }
  if (bet > CASINO_LIMITS.maxBet) {
    throw new ApiError(422, `الحد الأقصى للرهان ${CASINO_LIMITS.maxBet} نقطة ترفيهية`, 'BET_TOO_HIGH');
  }
}

/** Plays one instant round (everything except blackjack). */
export async function playInstant(input: PlayInput): Promise<PlayOutput> {
  const { userId, game, bet, params, requestId } = input;
  validateBet(bet);

  // A retried request must never deduct the stake twice. The unique index behind
  // this read is what enforces it; the read is only the fast path.
  if (requestId) {
    const seen = await prisma.casinoBet.findUnique({ where: { idempotencyKey: requestId } });
    if (seen && seen.userId === userId) {
      const user = await prisma.user.findUnique({ where: { id: userId }, select: { casinoBalance: true } });
      const outcome = (seen.outcome ?? {}) as Record<string, unknown>;
      return {
        betId: seen.id,
        game: seen.game,
        bet: seen.betPoints,
        payout: seen.payoutPoints,
        multiplier: seen.multiplier,
        balance: user?.casinoBalance ?? 0,
        outcome,
        detailAr: String(outcome.detailAr ?? ''),
        detailEn: String(outcome.detailEn ?? ''),
        serverSeedHash: seen.serverSeedHash,
        clientSeed: seen.clientSeed,
        nonce: seen.nonce
      } as PlayOutput;
    }
  }
  await ensureChipWallet(userId, CASINO_LIMITS.minBet);

  const lost = await dailyLoss(userId);
  if (lost + bet > CASINO_LIMITS.maxDailyLoss) {
    throw new ApiError(
      429,
      `وصلت للحد اليومي المسموح للخسارة (${CASINO_LIMITS.maxDailyLoss} نقطة ترفيهية). جرّب غدًا.`,
      'DAILY_LOSS_CAP'
    );
  }

  const seed = await getOrCreateSeed(userId);
  const nonce = seed.nonce + 1;
  const f = floats(seed.serverSeed, seed.clientSeed, nonce, game === 'OLYMPUS' ? OLYMPUS_FLOATS : game === 'CRYSTAL' ? CRYSTAL_FLOATS : 64);

  let round: RoundResult;
  switch (game) {
    case 'SLOTS':
      round = playSlots(f);
      break;
    case 'OLYMPUS':
      round = playOlympus(f);
      break;
    case 'CRYSTAL':
      round = playCrystal(f);
      break;
    case 'ROULETTE':
      round = playRoulette(f, String(params.betType || 'red'), params.number as number | undefined);
      break;
    case 'DICE':
      round = playDice(f, Number(params.target ?? 7), params.direction === 'under' ? 'under' : 'over');
      break;
    case 'CRASH':
      round = playCrash(f, Number(params.autoCashout ?? 2));
      break;
    case 'PLINKO': {
      const rows = [8, 12, 16].includes(Number(params.rows)) ? (Number(params.rows) as 8 | 12 | 16) : 12;
      round = playPlinko(f, rows);
      break;
    }
    case 'AMERICAN_ROULETTE':
      round = playAmericanRoulette(f, String(params.betType || 'red'), params.number as number | undefined);
      break;
    case 'MINES':
      round = playMines(f, Number(params.mines ?? 3), Array.isArray(params.picks) ? (params.picks as number[]) : []);
      break;
    case 'WHEEL':
      round = playWheel(f);
      break;
    case 'KENO':
      round = playKeno(f, Array.isArray(params.picks) ? (params.picks as number[]) : []);
      break;
    case 'BACCARAT': {
      const bet = String(params.bet || 'player');
      if (!['player', 'banker', 'tie'].includes(bet)) {
        throw new ApiError(422, 'نوع رهان غير معروف', 'BAD_BACCARAT_BET');
      }
      round = playBaccarat(f, bet as BaccaratBet);
      break;
    }
    case 'SICBO': {
      const bet = String(params.bet || 'small');
      if (!['small', 'big', 'triple', 'total'].includes(bet)) {
        throw new ApiError(422, 'نوع رهان غير معروف', 'BAD_SICBO_BET');
      }
      round = playSicBo(f, bet as SicBoBet, params.totalPick as number | undefined);
      break;
    }
    case 'NUMBER_CHALLENGE': {
      const bet = String(params.bet || 'exact');
      if (!['exact', 'parity', 'color', 'combo'].includes(bet)) {
        throw new ApiError(422, 'نوع رهان غير معروف', 'BAD_NUMBER_BET');
      }
      round = playNumberChallenge(
        f,
        bet as NumberBet,
        Number(params.pick ?? 0),
        params.combo as 'even-red' | 'odd-black' | 'even-black' | 'odd-red' | undefined
      );
      break;
    }
    case 'DICE_ARENA': {
      const bet = String(params.bet || 'win');
      if (!['win', 'over', 'under', 'double'].includes(bet)) {
        throw new ApiError(422, 'نوع رهان غير معروف', 'BAD_DICE_BET');
      }
      round = playDiceArena(f, bet as DiceArenaBet, Number(params.target ?? 7));
      break;
    }
    case 'TEXAS_HOLDEM': {
      const bet = String(params.bet || 'call');
      if (!['call', 'fold'].includes(bet)) {
        throw new ApiError(422, 'نوع رهان غير معروف', 'BAD_POKER_BET');
      }
      round = playTexasHoldem(f, bet as PokerBet);
      break;
    }
    case 'DRAGON_TIGER': {
      const bet = String(params.bet || 'dragon');
      if (!['dragon', 'tiger', 'tie'].includes(bet)) {
        throw new ApiError(422, 'نوع رهان غير معروف', 'BAD_DRAGON_TIGER_BET');
      }
      round = playDragonTiger(f, bet as DragonTigerBet);
      break;
    }
    case 'LIMBO': {
      round = playLimbo(f, Number(params.target ?? 2));
      break;
    }
    case 'COIN_FLIP':
      round = playCoinFlip(f, String(params.side || 'heads') as CoinSide, Number(params.flips ?? 1));
      break;
    case 'ANDAR_BAHAR':
      round = playAndarBahar(f, String(params.side || 'andar') as AndarBaharSide);
      break;
    case 'TEEN_PATTI':
      round = playTeenPatti(f);
      break;
    case 'SCRATCH':
      round = playScratch(f);
      break;
    case 'COLOR_PREDICTION':
      round = playColorPrediction(f, String(params.bet || 'red') as ColorBet, params.pick as number | undefined);
      break;
    case 'AVIATOR':
      round = playAviator(f, Number(params.target ?? 2));
      break;
    default:
      throw new ApiError(422, 'هذه اللعبة لا تُلعب فورًا', 'NOT_INSTANT');
  }

  const payout = Math.min(CASINO_LIMITS.maxPayout, Math.floor(bet * round.multiplier));

  const result = await prisma.$transaction(async (tx) => {
    // Deduct stake, then credit payout: two chip ledger rows, fully auditable.
    let balance = await debitChips(tx, userId, bet, 'BET', { refId: `${game}:${nonce}`, note: `رهان ${game}` });
    if (payout > 0) {
      balance = await creditChips(tx, userId, payout, 'WIN', {
        refId: `${game}:${nonce}`,
        note: `فوز ${game} ×${round.multiplier}`
      });
    }

    const row = await tx.casinoBet.create({
      data: {
        userId,
        game,
        betPoints: bet,
        payoutPoints: payout,
        multiplier: round.multiplier,
        status: 'SETTLED',
        outcome: { ...round.outcome, detailAr: round.detailAr, detailEn: round.detailEn },
        serverSeedHash: seed.serverSeedHash,
        clientSeed: seed.clientSeed,
        nonce,
        idempotencyKey: requestId ?? null,
        settledAt: new Date()
      }
    });

    await tx.casinoSeed.update({ where: { userId }, data: { nonce } });

    return { betId: row.id, balance };
  });

  return {
    betId: result.betId,
    game,
    bet,
    payout,
    multiplier: round.multiplier,
    balance: result.balance,
    outcome: round.outcome,
    detailAr: round.detailAr,
    detailEn: round.detailEn,
    serverSeedHash: seed.serverSeedHash,
    clientSeed: seed.clientSeed,
    nonce
  };
}

/** Deals a blackjack hand and freezes the stake. */
export async function dealBlackjackRound(userId: string, bet: number) {
  validateBet(bet);
  await ensureChipWallet(userId, CASINO_LIMITS.minBet);
  const lost = await dailyLoss(userId);
  if (lost + bet > CASINO_LIMITS.maxDailyLoss) {
    throw new ApiError(429, 'وصلت للحد اليومي المسموح للخسارة. جرّب غدًا.', 'DAILY_LOSS_CAP');
  }

  const seed = await getOrCreateSeed(userId);
  const nonce = seed.nonce + 1;
  const f = floats(seed.serverSeed, seed.clientSeed, nonce, 700);
  const { state, result } = dealBlackjack(f, bet);

  const created = await prisma.$transaction(async (tx) => {
    const newBalance = await debitChips(tx, userId, bet, 'BET', { refId: `BLACKJACK:${nonce}`, note: 'رهان BLACKJACK' });

    const row = await tx.casinoBet.create({
      data: {
        userId,
        game: 'BLACKJACK',
        betPoints: bet,
        payoutPoints: result?.payout ?? 0,
        multiplier: result?.multiplier ?? 0,
        status: result ? 'SETTLED' : 'ACTIVE',
        outcome: {},
        state: state as unknown as object,
        serverSeedHash: seed.serverSeedHash,
        clientSeed: seed.clientSeed,
        nonce,
        settledAt: result ? new Date() : null
      }
    });

    await tx.casinoSeed.update({ where: { userId }, data: { nonce } });
    return { row, balance: newBalance };
  });

  let balance = created.balance;
  if (result && result.payout > 0) {
    balance = await prisma.$transaction((tx) =>
      creditChips(tx, userId, result.payout, 'WIN', {
        refId: `BLACKJACK:${nonce}`,
        note: `فوز BLACKJACK ×${result.multiplier}`
      })
    );
  }

  return {
    betId: created.row.id,
    bet,
    balance,
    state,
    done: Boolean(result),
    payout: result?.payout ?? 0,
    multiplier: result?.multiplier ?? 0,
    detailAr: result?.detailAr ?? 'دورك — اختر اضرب أو قف',
    detailEn: result?.detailEn ?? 'Your turn — hit or stand'
  };
}

/** Applies hit/stand/double to an active blackjack hand. */
export async function blackjackTurn(userId: string, betId: string, action: 'hit' | 'stand' | 'double') {
  const row = await prisma.casinoBet.findUnique({ where: { id: betId } });
  if (!row || row.userId !== userId) throw new ApiError(404, 'الجولة غير موجودة', 'NOT_FOUND');
  if (row.status !== 'ACTIVE' || !row.state) throw new ApiError(409, 'الجولة منتهية', 'ROUND_DONE');

  const state = row.state as unknown as BlackjackState;
  let extraStake = 0;
  if (action === 'double') {
    if (state.player.length !== 2) throw new ApiError(422, 'المضاعفة متاحة في أول دورين فقط', 'DOUBLE_NOT_ALLOWED');
    extraStake = state.bet;
    const user = await prisma.user.findUnique({ where: { id: userId }, select: { casinoBalance: true } });
    if (!user || user.casinoBalance < extraStake) throw new ApiError(422, 'رصيد النقاط الترفيهية غير كافٍ للمضاعفة', 'INSUFFICIENT_CHIPS');
  }

  const { state: next, result } = blackjackAction(state, action);

  let balance = 0;
  await prisma.$transaction(async (tx) => {
    if (extraStake > 0) {
      await debitChips(tx, userId, extraStake, 'BET', { refId: `BLACKJACK:${row.nonce}:double`, note: 'مضاعفة BLACKJACK' });
    }

    await tx.casinoBet.update({
      where: { id: row.id },
      data: {
        state: next as unknown as object,
        betPoints: next.bet,
        status: result ? 'SETTLED' : 'ACTIVE',
        payoutPoints: result?.payout ?? 0,
        multiplier: result?.multiplier ?? 0,
        outcome: result
          ? { detailAr: result.detailAr, detailEn: result.detailEn, player: next.player, dealer: next.dealer }
          : {},
        settledAt: result ? new Date() : null
      }
    });

    const fresh = await tx.user.findUnique({ where: { id: userId }, select: { casinoBalance: true } });
    balance = fresh?.casinoBalance ?? 0;
  });

  if (result && result.payout > 0) {
    balance = await prisma.$transaction((tx) =>
      creditChips(tx, userId, result.payout, 'WIN', {
        refId: `BLACKJACK:${row.nonce}`,
        note: `فوز BLACKJACK ×${result.multiplier}`
      })
    );
  }

  return {
    betId: row.id,
    bet: next.bet,
    balance,
    state: next,
    done: Boolean(result),
    payout: result?.payout ?? 0,
    multiplier: result?.multiplier ?? 0,
    detailAr: result?.detailAr ?? 'دورك',
    detailEn: result?.detailEn ?? 'Your turn'
  };
}

/** Refunds an abandoned blackjack hand (called by the UI "leave" button). */
export async function abandonBlackjack(userId: string, betId: string) {
  const row = await prisma.casinoBet.findUnique({ where: { id: betId } });
  if (!row || row.userId !== userId) throw new ApiError(404, 'الجولة غير موجودة', 'NOT_FOUND');
  if (row.status !== 'ACTIVE') return { refunded: 0 };
  const refund = Math.floor(row.betPoints / 2); // 50% house rule for abandoning
  await prisma.$transaction(async (tx) => {
    await tx.casinoBet.update({
      where: { id: row.id },
      data: { status: 'CANCELLED', payoutPoints: refund, multiplier: 0.5, settledAt: new Date() }
    });
    if (refund > 0) {
      await creditChips(tx, userId, refund, 'REFUND', { refId: row.id, note: 'استرداد جزئي لجولة بلاك جاك متروكة' });
    }
  });
  return { refunded: refund };
}

/** Daily casino bonus (once per 24h), paid in play chips only. */
export async function claimDailyBonus(userId: string) {
  return claimDailyChips(userId);
}
