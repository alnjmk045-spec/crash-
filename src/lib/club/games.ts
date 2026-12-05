import { createHash, createHmac, randomBytes } from 'crypto';
import type { ClubGameKey } from '@prisma/client';

/**
 * CLUB game engine — pure functions only.
 *
 * Every outcome is derived from HMAC-SHA256(serverSeed, `${clientSeed}:${nonce}:${cursor}`).
 * The client never supplies a result. The seed triple is stored on every round
 * so a player can recompute it after the server seed is rotated and revealed.
 */

export type Card = { r: number; s: number }; // rank 1..13 (A=1), suit 0..3

export function sha256(input: string) {
  return createHash('sha256').update(input).digest('hex');
}

export function newServerSeed() {
  return randomBytes(32).toString('hex');
}

export function newClientSeed() {
  return randomBytes(8).toString('hex');
}

export function floats(serverSeed: string, clientSeed: string, nonce: number, count: number): number[] {
  const out: number[] = [];
  let cursor = 0;
  while (out.length < count) {
    const digest = createHmac('sha256', serverSeed).update(`${clientSeed}:${nonce}:${cursor}`).digest();
    for (let i = 0; i + 4 <= digest.length && out.length < count; i += 4) {
      out.push(digest.readUInt32BE(i) / 0x1_0000_0000);
    }
    cursor += 1;
  }
  return out;
}

export function shuffleShoe(f: number[], decks = 6): Card[] {
  const shoe: Card[] = [];
  for (let d = 0; d < decks; d++) {
    for (let s = 0; s < 4; s++) {
      for (let r = 1; r <= 13; r++) shoe.push({ r, s });
    }
  }
  for (let i = shoe.length - 1; i > 0; i--) {
    const j = Math.floor((f[i % f.length] ?? 0) * (i + 1));
    [shoe[i], shoe[j]] = [shoe[j], shoe[i]];
  }
  return shoe;
}

export function cardLabel(c: Card): string {
  const ranks = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  const suits = ['♠', '♥', '♦', '♣'];
  return `${ranks[c.r - 1]}${suits[c.s]}`;
}

export type GameResult = {
  payout: number;
  multiplier: number;
  outcome: Record<string, unknown>;
};

export type GameParams = Record<string, unknown>;

const num = (v: unknown, fallback = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);
const str = (v: unknown, fallback = '') => (typeof v === 'string' ? v : fallback);

// ---------------------------------------------------------------- ROULETTE
const RED = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);

export function playRoulette(f: number[], stake: number, params: GameParams): GameResult {
  const spin = Math.floor(f[0] * 37);
  const type = str(params.betType, 'red');
  const picked = Math.floor(num(params.number, -1));
  let win = false;
  let mult = 0;

  if (type === 'number') {
    win = picked === spin;
    mult = 36;
  } else if (type === 'green') {
    win = spin === 0;
    mult = 36;
  } else if (type === 'red' || type === 'black') {
    win = spin !== 0 && (type === 'red' ? RED.has(spin) : !RED.has(spin));
    mult = 2;
  } else if (type === 'even' || type === 'odd') {
    win = spin !== 0 && (type === 'even' ? spin % 2 === 0 : spin % 2 === 1);
    mult = 2;
  } else if (type === 'low' || type === 'high') {
    win = spin !== 0 && (type === 'low' ? spin <= 18 : spin >= 19);
    mult = 2;
  } else if (type.startsWith('dozen')) {
    const d = Number(type.slice(5));
    win = spin >= (d - 1) * 12 + 1 && spin <= d * 12;
    mult = 3;
  } else if (type.startsWith('column')) {
    const c = Number(type.slice(6));
    win = spin !== 0 && (spin - 1) % 3 === c - 1;
    mult = 3;
  }

  return {
    payout: win ? Math.floor(stake * mult) : 0,
    multiplier: win ? mult : 0,
    outcome: { spin, color: spin === 0 ? 'green' : RED.has(spin) ? 'red' : 'black', betType: type, picked, win }
  };
}

// ---------------------------------------------------------------- DICE
export function playDice(f: number[], stake: number, params: GameParams): GameResult {
  const target = Math.min(98, Math.max(2, Math.floor(num(params.target, 50))));
  const direction = str(params.direction, 'over') === 'under' ? 'under' : 'over';
  const roll = Math.floor(f[0] * 10000) / 100;
  const winChance = direction === 'over' ? (100 - target) / 100 : target / 100;
  const multiplier = Math.floor((0.99 / winChance) * 100) / 100;
  const win = direction === 'over' ? roll > target : roll < target;
  return {
    payout: win ? Math.floor(stake * multiplier) : 0,
    multiplier: win ? multiplier : 0,
    outcome: { roll, target, direction, winChance, win }
  };
}

// ---------------------------------------------------------------- CRASH
export function crashPoint(f: number): number {
  if (f < 0.03) return 1;
  const raw = 0.97 / (1 - f);
  return Math.min(1000, Math.floor(raw * 100) / 100);
}

export function playCrash(f: number[], stake: number, params: GameParams): GameResult {
  const autoCashout = Math.min(1000, Math.max(1.01, Math.floor(num(params.autoCashout, 2) * 100) / 100));
  const crash = crashPoint(f[0]);
  const win = crash >= autoCashout;
  return {
    payout: win ? Math.floor(stake * autoCashout) : 0,
    multiplier: win ? autoCashout : 0,
    outcome: { crashPoint: crash, autoCashout, win }
  };
}

// ---------------------------------------------------------------- MINES
function combinations(n: number, k: number): number {
  if (k < 0 || k > n) return 0;
  let r = 1;
  for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i;
  return Math.round(r);
}

export function playMines(f: number[], stake: number, params: GameParams): GameResult {
  const mines = Math.min(24, Math.max(1, Math.floor(num(params.mines, 3))));
  const picks = Math.min(25 - mines, Math.max(1, Math.floor(num(params.picks, 1))));

  // Two independent shuffles: one places the mines, the other decides which
  // cells the player reveals. Deriving the picks from the non-mine tail would
  // make a mine impossible to hit, which is exactly the kind of rigged board
  // this engine must never produce.
  const mineOrder = Array.from({ length: 25 }, (_, i) => i);
  for (let i = mineOrder.length - 1; i > 0; i--) {
    const j = Math.floor((f[i % f.length] ?? 0) * (i + 1));
    [mineOrder[i], mineOrder[j]] = [mineOrder[j], mineOrder[i]];
  }
  const minePositions = mineOrder.slice(0, mines).sort((a, b) => a - b);

  const pickOrder = Array.from({ length: 25 }, (_, i) => i);
  for (let i = pickOrder.length - 1; i > 0; i--) {
    const j = Math.floor((f[(i + 7) % f.length] ?? 0) * (i + 1));
    [pickOrder[i], pickOrder[j]] = [pickOrder[j], pickOrder[i]];
  }
  const chosen = pickOrder.slice(0, picks).sort((a, b) => a - b);

  const hitMine = chosen.some((p) => minePositions.includes(p));
  const fair = combinations(25, picks) / combinations(25 - mines, picks);
  const multiplier = Math.floor(fair * 0.97 * 100) / 100;
  return {
    payout: hitMine ? 0 : Math.floor(stake * multiplier),
    multiplier: hitMine ? 0 : multiplier,
    outcome: { mines, picks, minePositions, chosen, hitMine }
  };
}

// ---------------------------------------------------------------- PLINKO
const PLINKO: Record<string, Record<string, number[]>> = {
  '8': {
    low: [5.6, 2.1, 1.1, 1, 0.5, 1, 1.1, 2.1, 5.6],
    medium: [13, 3, 1.3, 0.7, 0.4, 0.7, 1.3, 3, 13],
    high: [29, 4, 1.5, 0.3, 0.2, 0.3, 1.5, 4, 29]
  },
  '12': {
    low: [10, 3, 1.6, 1.4, 1.1, 1, 0.5, 1, 1.1, 1.4, 1.6, 3, 10],
    medium: [33, 11, 4, 2, 1.1, 0.6, 0.3, 0.6, 1.1, 2, 4, 11, 33],
    high: [170, 24, 8.1, 2, 0.7, 0.2, 0.2, 0.2, 0.7, 2, 8.1, 24, 170]
  },
  '16': {
    low: [16, 9, 2, 1.4, 1.4, 1.2, 1.1, 1, 0.5, 1, 1.1, 1.2, 1.4, 1.4, 2, 9, 16],
    medium: [110, 41, 10, 5, 3, 1.5, 1, 0.5, 0.3, 0.5, 1, 1.5, 3, 5, 10, 41, 110],
    high: [1000, 130, 26, 9, 4, 2, 0.2, 0.2, 0.2, 0.2, 0.2, 2, 4, 9, 26, 130, 1000]
  }
};

export function plinkoTable(rows: number, risk: string): number[] {
  const r = PLINKO[String(rows)] ? String(rows) : '16';
  return PLINKO[r][risk] ?? PLINKO[r].medium;
}

export function playPlinko(f: number[], stake: number, params: GameParams): GameResult {
  const rows = [8, 12, 16].includes(Math.floor(num(params.rows, 16))) ? Math.floor(num(params.rows, 16)) : 16;
  const risk = ['low', 'medium', 'high'].includes(str(params.risk, 'medium')) ? str(params.risk, 'medium') : 'medium';
  const table = plinkoTable(rows, risk);
  let bucket = 0;
  const path: ('L' | 'R')[] = [];
  for (let i = 0; i < rows; i++) {
    const right = f[i] >= 0.5;
    path.push(right ? 'R' : 'L');
    if (right) bucket += 1;
  }
  const multiplier = table[bucket] ?? 0;
  return {
    payout: Math.floor(stake * multiplier),
    multiplier,
    outcome: { rows, risk, bucket, path, table }
  };
}

// ---------------------------------------------------------------- WHEEL
/**
 * 24 equally likely segments. Sum of multipliers = 23.30, so the theoretical
 * return is 23.30 / 24 = 97.08%. Verified by tests/club-games.test.ts.
 */
export const WHEEL_SEGMENTS = [
  0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
  0.3,
  0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5,
  1, 1,
  2, 5, 10
];

export function playWheel(f: number[], stake: number, params: GameParams): GameResult {
  const segments = WHEEL_SEGMENTS;
  const index = Math.floor(f[0] * segments.length);
  const multiplier = segments[index];
  return {
    payout: Math.floor(stake * multiplier),
    multiplier,
    outcome: { index, segments, multiplier }
  };
}

// ---------------------------------------------------------------- BACCARAT
export function baccaratValue(cards: Card[]): number {
  return cards.reduce((sum, c) => sum + (c.r >= 10 ? 0 : c.r), 0) % 10;
}

export function playBaccarat(f: number[], stake: number, params: GameParams): GameResult {
  const shoe = shuffleShoe(f, 8);
  let i = 0;
  const player: Card[] = [shoe[i++], shoe[i++]];
  const banker: Card[] = [shoe[i++], shoe[i++]];
  const bet = ['player', 'banker', 'tie'].includes(str(params.bet, 'player')) ? str(params.bet, 'player') : 'player';

  const pTotal = () => baccaratValue(player);
  const bTotal = () => baccaratValue(banker);

  if (pTotal() < 8 && bTotal() < 8) {
    let playerThird: Card | null = null;
    if (pTotal() <= 5) {
      playerThird = shoe[i++];
      player.push(playerThird);
    }
    const b = bTotal();
    const draw =
      playerThird === null
        ? b <= 5
        : b <= 2 ||
          (b === 3 && playerThird.r !== 8) ||
          (b === 4 && playerThird.r >= 2 && playerThird.r <= 7) ||
          (b === 5 && playerThird.r >= 4 && playerThird.r <= 7) ||
          (b === 6 && (playerThird.r === 6 || playerThird.r === 7));
    if (draw) banker.push(shoe[i++]);
  }

  const p = pTotal();
  const b = bTotal();
  const winner = p > b ? 'player' : b > p ? 'banker' : 'tie';
  let multiplier = 0;
  if (winner === 'tie' && bet !== 'tie') multiplier = 1; // push
  else if (bet === winner) multiplier = bet === 'banker' ? 1.95 : bet === 'tie' ? 9 : 2;

  return {
    payout: Math.floor(stake * multiplier),
    multiplier,
    outcome: {
      player: player.map(cardLabel),
      banker: banker.map(cardLabel),
      playerTotal: p,
      bankerTotal: b,
      winner,
      bet
    }
  };
}

// ---------------------------------------------------------------- DRAGON TIGER
export function playDragonTiger(f: number[], stake: number, params: GameParams): GameResult {
  const shoe = shuffleShoe(f, 8);
  const dragon = shoe[0];
  const tiger = shoe[1];
  const bet = ['dragon', 'tiger', 'tie'].includes(str(params.bet, 'dragon')) ? str(params.bet, 'dragon') : 'dragon';
  const dv = dragon.r === 1 ? 14 : dragon.r;
  const tv = tiger.r === 1 ? 14 : tiger.r;
  const winner = dv > tv ? 'dragon' : tv > dv ? 'tiger' : 'tie';
  let multiplier = 0;
  if (winner === 'tie' && bet !== 'tie') multiplier = 1;
  else if (bet === winner) multiplier = bet === 'tie' ? 9 : 2;
  return {
    payout: Math.floor(stake * multiplier),
    multiplier,
    outcome: { dragon: cardLabel(dragon), tiger: cardLabel(tiger), winner, bet }
  };
}

// ---------------------------------------------------------------- SIC BO
const SICBO_TOTAL: Record<number, number> = {
  4: 61, 5: 31, 6: 18, 7: 13, 8: 9, 9: 7, 10: 7, 11: 7, 12: 7, 13: 9, 14: 13, 15: 18, 16: 31, 17: 61
};

export function playSicBo(f: number[], stake: number, params: GameParams): GameResult {
  const dice = [1, 2, 3].map((i) => 1 + Math.floor(f[i] * 6));
  const total = dice.reduce((a, b) => a + b, 0);
  const triple = dice[0] === dice[1] && dice[1] === dice[2];
  const bet = str(params.bet, 'big');
  let multiplier = 0;

  if (bet === 'big') multiplier = !triple && total >= 11 ? 2 : 0;
  else if (bet === 'small') multiplier = !triple && total <= 10 ? 2 : 0;
  else if (bet === 'odd') multiplier = !triple && total % 2 === 1 ? 2 : 0;
  else if (bet === 'even') multiplier = !triple && total % 2 === 0 ? 2 : 0;
  else if (bet === 'anyTriple') multiplier = triple ? 31 : 0;
  else if (bet.startsWith('triple')) {
    const n = Number(bet.slice(6));
    multiplier = triple && dice[0] === n ? 181 : 0;
  } else if (bet.startsWith('total')) {
    const n = Number(bet.slice(5));
    multiplier = total === n ? (SICBO_TOTAL[n] ?? 0) : 0;
  }

  return {
    payout: Math.floor(stake * multiplier),
    multiplier,
    outcome: { dice, total, triple, bet }
  };
}

// ---------------------------------------------------------------- BLACKJACK
export type BlackjackState = {
  shoe: Card[];
  player: Card[];
  dealer: Card[];
  stake: number;
  doubled: boolean;
  done: boolean;
};

export function blackjackValue(cards: Card[]): { total: number; soft: boolean } {
  let total = 0;
  let aces = 0;
  for (const c of cards) {
    if (c.r === 1) {
      aces += 1;
      total += 11;
    } else total += c.r >= 10 ? 10 : c.r;
  }
  let soft = aces > 0;
  while (total > 21 && aces > 0) {
    total -= 10;
    aces -= 1;
    soft = aces > 0;
  }
  return { total, soft };
}

function settleBlackjack(state: BlackjackState, outcome: string): GameResult {
  const p = blackjackValue(state.player).total;
  const d = blackjackValue(state.dealer).total;
  let multiplier = 0;
  if (outcome === 'player_blackjack') multiplier = 2.5;
  else if (outcome === 'player_win' || outcome === 'dealer_bust') multiplier = 2;
  else if (outcome === 'push') multiplier = 1;
  return {
    payout: Math.floor(state.stake * multiplier),
    multiplier,
    outcome: {
      player: state.player.map(cardLabel),
      dealer: state.dealer.map(cardLabel),
      playerTotal: p,
      dealerTotal: d,
      result: outcome
    }
  };
}

export function dealBlackjack(f: number[], stake: number): { state: BlackjackState; result: GameResult | null } {
  const shoe = shuffleShoe(f, 6);
  const player = [shoe[0], shoe[2]];
  const dealer = [shoe[1], shoe[3]];
  const state: BlackjackState = { shoe: shoe.slice(4), player, dealer, stake, doubled: false, done: false };

  const p = blackjackValue(player).total;
  const d = blackjackValue(dealer).total;
  if (p === 21 || d === 21) {
    state.done = true;
    const outcome = p === 21 && d === 21 ? 'push' : p === 21 ? 'player_blackjack' : 'dealer_blackjack';
    return { state, result: settleBlackjack(state, outcome) };
  }
  return { state, result: null };
}

export function blackjackAction(
  state: BlackjackState,
  action: 'hit' | 'stand' | 'double'
): { state: BlackjackState; result: GameResult | null } {
  if (state.done) throw new Error('Round already settled');
  const next: BlackjackState = {
    ...state,
    player: [...state.player],
    dealer: [...state.dealer],
    shoe: [...state.shoe]
  };

  if (action === 'double') {
    if (next.player.length !== 2) throw new Error('Double is only allowed on the first two cards');
    next.stake *= 2;
    next.doubled = true;
    next.player.push(next.shoe.shift()!);
    if (blackjackValue(next.player).total > 21) {
      next.done = true;
      return { state: next, result: settleBlackjack(next, 'player_bust') };
    }
    return standAndSettle(next);
  }

  if (action === 'hit') {
    next.player.push(next.shoe.shift()!);
    if (blackjackValue(next.player).total > 21) {
      next.done = true;
      return { state: next, result: settleBlackjack(next, 'player_bust') };
    }
    return { state: next, result: null };
  }

  return standAndSettle(next);
}

function standAndSettle(state: BlackjackState): { state: BlackjackState; result: GameResult } {
  const next = { ...state, dealer: [...state.dealer], shoe: [...state.shoe] };
  while (blackjackValue(next.dealer).total < 17) next.dealer.push(next.shoe.shift()!);
  next.done = true;
  const p = blackjackValue(next.player).total;
  const d = blackjackValue(next.dealer).total;
  const outcome = d > 21 ? 'dealer_bust' : p > d ? 'player_win' : p < d ? 'dealer_win' : 'push';
  return { state: next, result: settleBlackjack(next, outcome) };
}

// ---------------------------------------------------------------- dispatcher
export function playOneShot(game: ClubGameKey, f: number[], stake: number, params: GameParams): GameResult {
  switch (game) {
    case 'ROULETTE':
      return playRoulette(f, stake, params);
    case 'DICE':
      return playDice(f, stake, params);
    case 'CRASH':
      return playCrash(f, stake, params);
    case 'MINES':
      return playMines(f, stake, params);
    case 'PLINKO':
      return playPlinko(f, stake, params);
    case 'WHEEL':
      return playWheel(f, stake, params);
    case 'BACCARAT':
      return playBaccarat(f, stake, params);
    case 'DRAGON_TIGER':
      return playDragonTiger(f, stake, params);
    case 'SIC_BO':
      return playSicBo(f, stake, params);
    default:
      throw new Error(`Game ${game} is not a one-shot game`);
  }
}
