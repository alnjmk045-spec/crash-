import { createHash, createHmac, randomBytes } from 'crypto';
import { prisma } from './db';
import { awardPoints } from './points';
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
  type BaccaratBet,
  type SicBoBet,
  type DiceArenaBet,
  type NumberBet,
  type PokerBet
} from './casino/originals';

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
  | 'AMERICAN_ROULETTE'
  | 'MINES'
  | 'WHEEL'
  | 'KENO'
  | 'BACCARAT'
  | 'SICBO'
  | 'NUMBER_CHALLENGE'
  | 'DICE_ARENA'
  | 'TEXAS_HOLDEM';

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
    taglineAr: '٣ بكرات، ٦ رموز، حتى ٦٠ ضعف',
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
    taglineAr: '٣٧ رقمًا، رهانات داخلية وخارجية',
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
    taglineAr: '٨ / ١٢ / ١٦ صفًا — حتى ١٥٠ ضعف',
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
    taglineAr: 'اقترب من ٢١ بدون ما تعديها',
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

const SLOT_SYMBOLS = ['💎', '👑', '🔥', '⭐', '🍒', '🍋'] as const;
const SLOT_WEIGHTS = [2, 3, 5, 7, 9, 12];
const SLOT_TRIPLE = [60, 30, 15, 8, 5, 3];
const SLOT_PAIR = 1.4;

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

export function playSlots(f: number[]): RoundResult {
  const reels = [0, 1, 2].map((i) => pickWeighted(f[i], SLOT_WEIGHTS));
  const symbols = reels.map((i) => SLOT_SYMBOLS[i]);
  let multiplier = 0;
  let detailAr = 'لا يوجد فوز';
  let detailEn = 'No win';
  if (reels[0] === reels[1] && reels[1] === reels[2]) {
    multiplier = SLOT_TRIPLE[reels[0]];
    detailAr = `ثلاثة ${symbols[0]} — ${multiplier}×`;
    detailEn = `Three ${symbols[0]} — ${multiplier}x`;
  } else if (reels[0] === reels[1] || reels[1] === reels[2] || reels[0] === reels[2]) {
    multiplier = SLOT_PAIR;
    detailAr = `زوج — ${multiplier}×`;
    detailEn = `Pair — ${multiplier}x`;
  }
  return { outcome: { reels, symbols }, multiplier, payout: 0, detailAr, detailEn };
}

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

export function playDice(f: number[], target: number, direction: 'over' | 'under'): RoundResult {
  const t = Math.min(98, Math.max(2, Math.round(target)));
  const roll = Math.floor(f[0] * 10_000) / 100; // 0.00 .. 99.99
  const win = direction === 'over' ? roll > t : roll < t;
  const chance = direction === 'over' ? (99.99 - t) / 100 : t / 100;
  const multiplier = win ? Math.round((0.99 / chance) * 100) / 100 : 0;
  return {
    outcome: { roll, target: t, direction },
    multiplier,
    payout: 0,
    detailAr: `النتيجة ${roll.toFixed(2)} — ${win ? `فوز ${multiplier}×` : 'خسارة'}`,
    detailEn: `Roll ${roll.toFixed(2)} — ${win ? `win ${multiplier}x` : 'loss'}`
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
      return { state, result: { outcome: {}, multiplier: 2.5, payout: Math.floor(bet * 2.5), detailAr: 'بلاك جاك! ٣:٢', detailEn: 'Blackjack! 3:2' } };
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
      result: { outcome: {}, multiplier: 0, payout: 0, detailAr: `تجاوزت ٢١ (${playerTotal})`, detailEn: `Bust (${playerTotal})` }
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
    throw new ApiError(422, `الحد الأدنى للرهان ${CASINO_LIMITS.minBet} نقطة`, 'BET_TOO_LOW');
  }
  if (bet > CASINO_LIMITS.maxBet) {
    throw new ApiError(422, `الحد الأقصى للرهان ${CASINO_LIMITS.maxBet} نقطة`, 'BET_TOO_HIGH');
  }
}

/** Plays one instant round (everything except blackjack). */
export async function playInstant(input: PlayInput): Promise<PlayOutput> {
  const { userId, game, bet, params } = input;
  validateBet(bet);

  const lost = await dailyLoss(userId);
  if (lost + bet > CASINO_LIMITS.maxDailyLoss) {
    throw new ApiError(
      429,
      `وصلت للحد اليومي المسموح للخسارة (${CASINO_LIMITS.maxDailyLoss} نقطة). جرّب غدًا.`,
      'DAILY_LOSS_CAP'
    );
  }

  const seed = await getOrCreateSeed(userId);
  const nonce = seed.nonce + 1;
  const f = floats(seed.serverSeed, seed.clientSeed, nonce, 64);

  let round: RoundResult;
  switch (game) {
    case 'SLOTS':
      round = playSlots(f);
      break;
    case 'ROULETTE':
      round = playRoulette(f, String(params.betType || 'red'), params.number as number | undefined);
      break;
    case 'DICE':
      round = playDice(f, Number(params.target ?? 50), params.direction === 'under' ? 'under' : 'over');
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
    default:
      throw new ApiError(422, 'هذه اللعبة لا تُلعب فورًا', 'NOT_INSTANT');
  }

  const payout = Math.min(CASINO_LIMITS.maxPayout, Math.floor(bet * round.multiplier));

  const result = await prisma.$transaction(async (tx) => {
    // Deduct stake, then credit payout — two ledger rows, fully auditable.
    const debited = await tx.user.update({
      where: { id: userId },
      data: { pointsBalance: { decrement: bet } },
      select: { pointsBalance: true }
    });
    if (debited.pointsBalance < 0) throw new ApiError(422, 'رصيد النقاط غير كافٍ', 'INSUFFICIENT_POINTS');

    await tx.pointsLedger.create({
      data: {
        userId,
        amount: -bet,
        reason: 'CASINO_BET',
        refType: 'casino',
        refId: `${game}:${nonce}`,
        note: `رهان ${game}`,
        balanceAfter: debited.pointsBalance
      }
    });

    let balance = debited.pointsBalance;
    if (payout > 0) {
      const credited = await tx.user.update({
        where: { id: userId },
        data: { pointsBalance: { increment: payout } },
        select: { pointsBalance: true }
      });
      balance = credited.pointsBalance;
      await tx.pointsLedger.create({
        data: {
          userId,
          amount: payout,
          reason: 'CASINO_WIN',
          refType: 'casino',
          refId: `${game}:${nonce}`,
          note: `فوز ${game} ×${round.multiplier}`,
          balanceAfter: balance
        }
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
  const lost = await dailyLoss(userId);
  if (lost + bet > CASINO_LIMITS.maxDailyLoss) {
    throw new ApiError(429, 'وصلت للحد اليومي المسموح للخسارة. جرّب غدًا.', 'DAILY_LOSS_CAP');
  }

  const seed = await getOrCreateSeed(userId);
  const nonce = seed.nonce + 1;
  const f = floats(seed.serverSeed, seed.clientSeed, nonce, 700);
  const { state, result } = dealBlackjack(f, bet);

  const created = await prisma.$transaction(async (tx) => {
    const debited = await tx.user.update({
      where: { id: userId },
      data: { pointsBalance: { decrement: bet } },
      select: { pointsBalance: true }
    });
    if (debited.pointsBalance < 0) throw new ApiError(422, 'رصيد النقاط غير كافٍ', 'INSUFFICIENT_POINTS');

    await tx.pointsLedger.create({
      data: {
        userId,
        amount: -bet,
        reason: 'CASINO_BET',
        refType: 'casino',
        refId: `BLACKJACK:${nonce}`,
        note: 'رهان BLACKJACK',
        balanceAfter: debited.pointsBalance
      }
    });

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
    return { row, balance: debited.pointsBalance };
  });

  let balance = created.balance;
  if (result && result.payout > 0) {
    const credited = await prisma.user.update({
      where: { id: userId },
      data: { pointsBalance: { increment: result.payout } },
      select: { pointsBalance: true }
    });
    balance = credited.pointsBalance;
    await prisma.pointsLedger.create({
      data: {
        userId,
        amount: result.payout,
        reason: 'CASINO_WIN',
        refType: 'casino',
        refId: `BLACKJACK:${nonce}`,
        note: `فوز BLACKJACK ×${result.multiplier}`,
        balanceAfter: balance
      }
    });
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
    const user = await prisma.user.findUnique({ where: { id: userId }, select: { pointsBalance: true } });
    if (!user || user.pointsBalance < extraStake) throw new ApiError(422, 'رصيد النقاط غير كافٍ للمضاعفة', 'INSUFFICIENT_POINTS');
  }

  const { state: next, result } = blackjackAction(state, action);

  let balance = 0;
  await prisma.$transaction(async (tx) => {
    if (extraStake > 0) {
      const debited = await tx.user.update({
        where: { id: userId },
        data: { pointsBalance: { decrement: extraStake } },
        select: { pointsBalance: true }
      });
      if (debited.pointsBalance < 0) throw new ApiError(422, 'رصيد النقاط غير كافٍ', 'INSUFFICIENT_POINTS');
      await tx.pointsLedger.create({
        data: {
          userId,
          amount: -extraStake,
          reason: 'CASINO_BET',
          refType: 'casino',
          refId: `BLACKJACK:${row.nonce}:double`,
          note: 'مضاعفة BLACKJACK',
          balanceAfter: debited.pointsBalance
        }
      });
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

    const fresh = await tx.user.findUnique({ where: { id: userId }, select: { pointsBalance: true } });
    balance = fresh?.pointsBalance ?? 0;
  });

  if (result && result.payout > 0) {
    const credited = await prisma.user.update({
      where: { id: userId },
      data: { pointsBalance: { increment: result.payout } },
      select: { pointsBalance: true }
    });
    balance = credited.pointsBalance;
    await prisma.pointsLedger.create({
      data: {
        userId,
        amount: result.payout,
        reason: 'CASINO_WIN',
        refType: 'casino',
        refId: `BLACKJACK:${row.nonce}`,
        note: `فوز BLACKJACK ×${result.multiplier}`,
        balanceAfter: balance
      }
    });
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
    const user = await tx.user.update({
      where: { id: userId },
      data: { pointsBalance: { increment: refund } },
      select: { pointsBalance: true }
    });
    await tx.pointsLedger.create({
      data: {
        userId,
        amount: refund,
        reason: 'CASINO_REFUND',
        refType: 'casino',
        refId: row.id,
        note: 'استرداد جزئي لجولة بلاك جاك متروكة',
        balanceAfter: user.pointsBalance
      }
    });
  });
  return { refunded: refund };
}

/** Daily casino bonus (once per 24h) — keeps the loop alive for new players. */
export async function claimDailyBonus(userId: string) {
  const since = new Date(Date.now() - 24 * 3600 * 1000);
  const recent = await prisma.pointsLedger.findFirst({
    where: { userId, reason: 'DAILY_BONUS', createdAt: { gte: since } }
  });
  if (recent) {
    const nextAt = new Date(recent.createdAt.getTime() + 24 * 3600 * 1000);
    return { claimed: false, amount: 0, nextAt };
  }
  const base = 250;
  const res = await awardPoints({
    userId,
    amount: base,
    reason: 'DAILY_BONUS',
    refType: 'casino_daily',
    note: 'مكافأة يومية للكازينو',
    boost: true
  });
  return { claimed: true, amount: res.amount, nextAt: new Date(Date.now() + 24 * 3600 * 1000) };
}
