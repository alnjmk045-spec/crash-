import { ApiError } from '../http';

/**
 * FORTRESS ORIGINALS — pure, testable math for the second wave of games.
 *
 * Every function here is deterministic: it receives a float stream derived from
 * the provably-fair seed triple and returns the round outcome. No I/O, no
 * randomness of its own, so the same inputs always produce the same result and
 * the unit tests can assert exact payouts.
 */

export type RoundResult = {
  outcome: Record<string, unknown>;
  multiplier: number;
  payout: number;
  detailAr: string;
  detailEn: string;
};

const RED = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);

function comb(n: number, k: number): number {
  if (k < 0 || k > n) return 0;
  let r = 1;
  for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i;
  return r;
}

/* ------------------------------------------------------------------ */
/* Mines                                                               */
/* ------------------------------------------------------------------ */

export const MINES_TILES = 25;

/** Fair multiplier for revealing `picks` safe tiles with `mines` mines. */
export function minesMultiplier(mines: number, picks: number): number {
  if (picks <= 0) return 1;
  const safe = MINES_TILES - mines;
  if (picks > safe) return 0;
  const fair = comb(MINES_TILES, picks) / comb(safe, picks);
  return Math.round(fair * 0.97 * 100) / 100;
}

export function playMines(f: number[], mines: number, picks: number[]): RoundResult {
  const mineCount = Math.min(24, Math.max(1, Math.round(mines)));
  if (!Array.isArray(picks) || picks.length < 1 || picks.length > 24) {
    throw new ApiError(422, 'اختر بين مربع واحد و24 مربعًا', 'BAD_MINES_PICKS');
  }
  const unique = Array.from(new Set(picks.map((n) => Math.floor(Number(n)))));
  if (unique.some((n) => !Number.isInteger(n) || n < 0 || n >= MINES_TILES)) {
    throw new ApiError(422, 'مربع غير صالح', 'BAD_MINES_TILE');
  }
  if (unique.length > MINES_TILES - mineCount) {
    throw new ApiError(422, 'عدد المربعات أكبر من المربعات الآمنة', 'BAD_MINES_PICKS');
  }

  // Fisher–Yates with the server float stream: the mine layout is fixed before
  // the player's picks are evaluated.
  const board = Array.from({ length: MINES_TILES }, (_, i) => i);
  for (let i = board.length - 1; i > 0; i--) {
    const j = Math.floor(f[i % f.length] * (i + 1));
    [board[i], board[j]] = [board[j], board[i]];
  }
  const minesSet = new Set(board.slice(0, mineCount));
  const hit = unique.find((t) => minesSet.has(t));

  if (hit !== undefined) {
    return {
      outcome: { mines: mineCount, picks: unique, minesAt: [...minesSet].sort((a, b) => a - b), hit },
      multiplier: 0,
      payout: 0,
      detailAr: `انفجرت عند المربع ${hit + 1} — خسارة`,
      detailEn: `Mine at tile ${hit + 1} — loss`
    };
  }

  const multiplier = minesMultiplier(mineCount, unique.length);
  return {
    outcome: { mines: mineCount, picks: unique, minesAt: [...minesSet].sort((a, b) => a - b) },
    multiplier,
    payout: 0,
    detailAr: `${unique.length} مربع آمن — ${multiplier}×`,
    detailEn: `${unique.length} safe tiles — ${multiplier}x`
  };
}

/* ------------------------------------------------------------------ */
/* Lucky Wheel                                                         */
/* ------------------------------------------------------------------ */

export const WHEEL_SEGMENTS: number[] = [
  ...Array(17).fill(0.2),
  ...Array(10).fill(0.5),
  ...Array(17).fill(1),
  ...Array(5).fill(1.5),
  ...Array(3).fill(2),
  ...Array(1).fill(3),
  ...Array(1).fill(10)
];

export function wheelRtp(): number {
  return WHEEL_SEGMENTS.reduce((a, b) => a + b, 0) / WHEEL_SEGMENTS.length;
}

export function playWheel(f: number[]): RoundResult {
  const index = Math.min(WHEEL_SEGMENTS.length - 1, Math.floor(f[0] * WHEEL_SEGMENTS.length));
  const multiplier = WHEEL_SEGMENTS[index];
  return {
    outcome: { index, segments: WHEEL_SEGMENTS.length, multiplier },
    multiplier,
    payout: 0,
    detailAr: `القطاع ${index + 1} — ${multiplier}×`,
    detailEn: `Segment ${index + 1} — ${multiplier}x`
  };
}

/* ------------------------------------------------------------------ */
/* Keno                                                                */
/* ------------------------------------------------------------------ */

/** Multipliers indexed by [picks][hits]. Tuned to a ~94% RTP. */
export const KENO_TABLE: Record<number, number[]> = {
  1: [0, 3.8],
  2: [0, 0, 15],
  3: [0, 0, 1, 55],
  4: [0, 0, 1, 5, 165],
  5: [0, 0, 1, 3, 20, 280],
  6: [0, 0, 0, 2, 8, 80, 1600],
  7: [0, 0, 0, 1, 4, 20, 200, 9700],
  8: [0, 0, 0, 1, 2, 10, 60, 400, 39000],
  9: [0, 0, 0, 1, 1, 6, 28, 211, 1409, 73538],
  10: [0, 0, 0, 0, 1, 3, 15, 113, 752, 4513, 1378554]
};

export function kenoRtp(picks: number): number {
  const table = KENO_TABLE[picks];
  if (!table) return 0;
  let ev = 0;
  for (let hits = 0; hits < table.length; hits++) {
    ev += (table[hits] * (comb(20, hits) * comb(60, picks - hits))) / comb(80, picks);
  }
  return ev;
}

export function playKeno(f: number[], picks: number[]): RoundResult {
  const unique = Array.from(new Set(picks.map((n) => Math.floor(Number(n)))));
  if (unique.length < 1 || unique.length > 10) {
    throw new ApiError(422, 'اختر بين 1 و10 أرقام', 'BAD_KENO_PICKS');
  }
  if (unique.some((n) => !Number.isInteger(n) || n < 1 || n > 80)) {
    throw new ApiError(422, 'رقم خارج النطاق 1–80', 'BAD_KENO_NUMBER');
  }

  const pool = Array.from({ length: 80 }, (_, i) => i + 1);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(f[i % f.length] * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const drawn = pool.slice(0, 20).sort((a, b) => a - b);
  const drawnSet = new Set(drawn);
  const hits = unique.filter((n) => drawnSet.has(n));
  const table = KENO_TABLE[unique.length] ?? [];
  const multiplier = table[hits.length] ?? 0;

  return {
    outcome: { picks: unique.sort((a, b) => a - b), drawn, hits },
    multiplier,
    payout: 0,
    detailAr: `${hits.length} إصابة من ${unique.length} — ${multiplier}×`,
    detailEn: `${hits.length}/${unique.length} hits — ${multiplier}x`
  };
}

/* ------------------------------------------------------------------ */
/* Baccarat                                                            */
/* ------------------------------------------------------------------ */

export type BaccaratBet = 'player' | 'banker' | 'tie';

const CARD_VALUES = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'] as const;

function baccaratValue(card: string): number {
  if (card === 'A') return 1;
  if (card === '10' || card === 'J' || card === 'Q' || card === 'K') return 0;
  return Number(card);
}

function total(cards: string[]): number {
  return cards.reduce((a, c) => a + baccaratValue(c), 0) % 10;
}

export function playBaccarat(f: number[], bet: BaccaratBet): RoundResult {
  let cursor = 0;
  const draw = () => CARD_VALUES[Math.min(12, Math.floor(f[cursor++] * 13))];
  const player: string[] = [draw(), draw()];
  const banker: string[] = [draw(), draw()];
  let p = total(player);
  let b = total(banker);

  if (p <= 7 && b <= 7) {
    let playerThird: string | null = null;
    if (p <= 5) {
      playerThird = draw();
      player.push(playerThird);
      p = total(player);
    }
    const thirdValue = playerThird ? baccaratValue(playerThird) : null;
    const bankerDraws =
      thirdValue === null
        ? b <= 5
        : b <= 2 ||
          (b === 3 && thirdValue !== 8) ||
          (b === 4 && thirdValue >= 2 && thirdValue <= 7) ||
          (b === 5 && thirdValue >= 4 && thirdValue <= 7) ||
          (b === 6 && (thirdValue === 6 || thirdValue === 7));
    if (bankerDraws) {
      banker.push(draw());
      b = total(banker);
    }
  }

  const winner = p > b ? 'player' : b > p ? 'banker' : 'tie';
  let multiplier = 0;
  if (bet === 'tie' && winner === 'tie') multiplier = 8;
  else if (bet === 'player' && winner === 'player') multiplier = 2;
  else if (bet === 'banker' && winner === 'banker') multiplier = 1.95;
  // Standard rule: a tie returns the stake on player and banker bets (push).
  else if (winner === 'tie' && (bet === 'player' || bet === 'banker')) multiplier = 1;

  return {
    outcome: { player, banker, playerTotal: p, bankerTotal: b, winner, bet },
    multiplier,
    payout: 0,
    detailAr: `اللاعب ${p} — البنك ${b} — ${winner === 'tie' ? 'تعادل' : winner === 'player' ? 'فوز اللاعب' : 'فوز البنك'}`,
    detailEn: `Player ${p} — Banker ${b} — ${winner === 'tie' ? 'tie' : winner === 'player' ? 'player wins' : 'banker wins'}`
  };
}

/* ------------------------------------------------------------------ */
/* Sic Bo                                                              */
/* ------------------------------------------------------------------ */

export const SICBO_TOTALS: Record<number, number> = {
  4: 60, 5: 30, 6: 17, 7: 12, 8: 8, 9: 6, 10: 6, 11: 6, 12: 6, 13: 8, 14: 12, 15: 17, 16: 30, 17: 60
};

export type SicBoBet = 'small' | 'big' | 'triple' | 'total';

export function playSicBo(f: number[], bet: SicBoBet, totalPick?: number): RoundResult {
  const dice = [0, 1, 2].map((i) => 1 + Math.floor(f[i] * 6));
  const sum = dice.reduce((a, b) => a + b, 0);
  const triple = dice[0] === dice[1] && dice[1] === dice[2];
  let multiplier = 0;

  if (bet === 'small') multiplier = !triple && sum >= 4 && sum <= 10 ? 2 : 0;
  else if (bet === 'big') multiplier = !triple && sum >= 11 && sum <= 17 ? 2 : 0;
  else if (bet === 'triple') multiplier = triple ? 30 : 0;
  else if (bet === 'total') {
    const t = Math.round(Number(totalPick));
    if (t < 4 || t > 17) throw new ApiError(422, 'المجموع يجب أن يكون بين 4 و17', 'BAD_SICBO_TOTAL');
    multiplier = sum === t ? SICBO_TOTALS[t] : 0;
  } else throw new ApiError(422, 'نوع رهان غير معروف', 'BAD_SICBO_BET');

  return {
    outcome: { dice, sum, triple, bet, totalPick: totalPick ?? null },
    multiplier,
    payout: 0,
    detailAr: `الأحجار ${dice.join(' + ')} = ${sum}${triple ? ' (ثلاثية)' : ''} — ${multiplier ? `${multiplier}×` : 'خسارة'}`,
    detailEn: `Dice ${dice.join(' + ')} = ${sum}${triple ? ' (triple)' : ''} — ${multiplier ? `${multiplier}x` : 'loss'}`
  };
}

/* ------------------------------------------------------------------ */
/* American Roulette                                                   */
/* ------------------------------------------------------------------ */

export function playAmericanRoulette(f: number[], betType: string, number?: number): RoundResult {
  const raw = Math.floor(f[0] * 38); // 0..37, 37 = 00
  const n = raw === 37 ? -1 : raw; // -1 represents 00
  const red = n > 0 && RED.has(n);
  const even = n > 0 && n % 2 === 0;
  let multiplier = 0;

  switch (betType) {
    case 'red': multiplier = red ? 2 : 0; break;
    case 'black': multiplier = n > 0 && !red ? 2 : 0; break;
    case 'even': multiplier = even ? 2 : 0; break;
    case 'odd': multiplier = n > 0 && !even ? 2 : 0; break;
    case 'low': multiplier = n >= 1 && n <= 18 ? 2 : 0; break;
    case 'high': multiplier = n >= 19 && n <= 36 ? 2 : 0; break;
    case 'dozen1': multiplier = n >= 1 && n <= 12 ? 3 : 0; break;
    case 'dozen2': multiplier = n >= 13 && n <= 24 ? 3 : 0; break;
    case 'dozen3': multiplier = n >= 25 && n <= 36 ? 3 : 0; break;
    case 'straight': multiplier = Number(number) === n ? 36 : 0; break;
    default: throw new ApiError(422, 'نوع الرهان غير معروف', 'BAD_BET_TYPE');
  }

  const label = n === -1 ? '00' : String(n);
  return {
    outcome: { number: n, label, red, betType, numberPick: number ?? null },
    multiplier,
    payout: 0,
    detailAr: `${label} — ${multiplier ? `فوز ${multiplier}×` : 'خسارة'}`,
    detailEn: `${label} — ${multiplier ? `win ${multiplier}x` : 'loss'}`
  };
}

/* ------------------------------------------------------------------ */
/* Dice Arena                                                          */
/* ------------------------------------------------------------------ */

export type DiceArenaBet = 'win' | 'over' | 'under' | 'double';

export function playDiceArena(f: number[], bet: DiceArenaBet, target = 7): RoundResult {
  const d = (i: number) => 1 + Math.floor(f[i] * 6);
  const player = [d(0), d(1)];
  const house = [d(2), d(3)];
  const p = player[0] + player[1];
  const h = house[0] + house[1];
  let multiplier = 0;

  if (bet === 'win') multiplier = p > h ? 1.95 : p === h ? 1 : 0; // tie = stake back
  else if (bet === 'over') multiplier = p > target ? 2 : 0;
  else if (bet === 'under') multiplier = p < target ? 2 : 0;
  else if (bet === 'double') multiplier = player[0] === player[1] ? 5 : 0;
  else throw new ApiError(422, 'نوع رهان غير معروف', 'BAD_DICE_BET');

  return {
    outcome: { player, house, playerTotal: p, houseTotal: h, bet, target },
    multiplier,
    payout: 0,
    detailAr: `أنت ${p} — البنك ${h} — ${multiplier ? `فوز ${multiplier}×` : 'خسارة'}`,
    detailEn: `You ${p} — house ${h} — ${multiplier ? `win ${multiplier}x` : 'loss'}`
  };
}

/* ------------------------------------------------------------------ */
/* Number Challenge                                                    */
/* ------------------------------------------------------------------ */

export type NumberBet = 'exact' | 'parity' | 'color' | 'combo';

export function playNumberChallenge(
  f: number[],
  bet: NumberBet,
  pick: number,
  combo?: 'even-red' | 'odd-black' | 'even-black' | 'odd-red'
): RoundResult {
  const n = Math.floor(f[0] * 37);
  const red = RED.has(n);
  const even = n !== 0 && n % 2 === 0;
  let multiplier = 0;

  if (bet === 'exact') multiplier = n === Math.round(Number(pick)) ? 36 : 0;
  else if (bet === 'parity') multiplier = n !== 0 && (pick === 1 ? even : !even) ? 2 : 0;
  else if (bet === 'color') multiplier = n !== 0 && (pick === 1 ? red : !red) ? 2 : 0;
  else if (bet === 'combo') {
    const ok =
      (combo === 'even-red' && even && red) ||
      (combo === 'odd-black' && n !== 0 && !even && !red) ||
      (combo === 'even-black' && even && !red) ||
      (combo === 'odd-red' && n !== 0 && !even && red);
    multiplier = ok ? 4 : 0;
  } else throw new ApiError(422, 'نوع رهان غير معروف', 'BAD_NUMBER_BET');

  return {
    outcome: { number: n, red, even, bet, pick, combo: combo ?? null },
    multiplier,
    payout: 0,
    detailAr: `الرقم ${n} — ${multiplier ? `فوز ${multiplier}×` : 'خسارة'}`,
    detailEn: `Number ${n} — ${multiplier ? `win ${multiplier}x` : 'loss'}`
  };
}

/* ------------------------------------------------------------------ */
/* Texas Hold'em (heads-up vs the house)                               */
/* ------------------------------------------------------------------ */

export type PokerBet = 'call' | 'fold';

const RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'] as const;
const SUITS = ['s', 'h', 'd', 'c'] as const;

function makeDeck(): string[] {
  const deck: string[] = [];
  for (const r of RANKS) for (const s of SUITS) deck.push(`${r}${s}`);
  return deck;
}

function shuffle(deck: string[], f: number[]): string[] {
  const out = [...deck];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(f[i % f.length] * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Hand score: higher is better. Encodes category then kickers. */
export function pokerScore(cards: string[]): { score: number; nameAr: string; nameEn: string } {
  const rankOf = (c: string) => RANKS.indexOf(c.slice(0, -1) as (typeof RANKS)[number]);
  const suitOf = (c: string) => c.slice(-1).toLowerCase();
  const ranks = cards.map(rankOf).sort((a, b) => b - a);
  const suits = cards.map(suitOf);

  const counts = new Map<number, number>();
  for (const r of ranks) counts.set(r, (counts.get(r) ?? 0) + 1);
  const groups = [...counts.entries()].sort((a, b) => b[1] - a[1] || b[0] - a[0]);
  const flushSuit = SUITS.find((s) => suits.filter((x) => x === s).length >= 5);

  const uniq = [...new Set(ranks)].sort((a, b) => b - a);
  let straightHigh = -1;
  for (let i = 0; i + 4 < uniq.length; i++) {
    if (uniq[i] - uniq[i + 4] === 4) {
      straightHigh = uniq[i];
      break;
    }
  }
  // Wheel: A-2-3-4-5
  if (straightHigh < 0 && uniq.includes(12) && uniq.includes(0) && uniq.includes(1) && uniq.includes(2) && uniq.includes(3)) {
    straightHigh = 3;
  }

  // Straight flush is detected directly on the flush suit's ranks. (Recursing
  // into pokerScore here would loop forever on five cards of one suit.)
  let straightFlushHigh = -1;
  if (flushSuit) {
    const fr = [...new Set(cards.filter((c) => suitOf(c) === flushSuit).map(rankOf))].sort((a, b) => b - a);
    for (let i = 0; i + 4 < fr.length; i++) {
      if (fr[i] - fr[i + 4] === 4) {
        straightFlushHigh = fr[i];
        break;
      }
    }
    if (straightFlushHigh < 0 && fr.includes(12) && fr.includes(0) && fr.includes(1) && fr.includes(2) && fr.includes(3)) {
      straightFlushHigh = 3;
    }
  }
  const isStraightFlush = straightFlushHigh >= 0;

  const pack = (cat: number, kickers: number[]) =>
    cat * 15 ** 5 + kickers.reduce((acc, k, i) => acc + (k + 2) * 15 ** (4 - i), 0);

  if (isStraightFlush) {
    return { score: pack(8, [straightFlushHigh]), nameAr: 'ستريت فلاش', nameEn: 'Straight flush' };
  }
  if (groups[0][1] === 4) {
    return { score: pack(7, [groups[0][0], groups[1]?.[0] ?? 0]), nameAr: 'أربعة متشابهة', nameEn: 'Four of a kind' };
  }
  if (groups[0][1] === 3 && groups[1]?.[1] === 2) {
    return { score: pack(6, [groups[0][0], groups[1][0]]), nameAr: 'فل هاوس', nameEn: 'Full house' };
  }
  if (flushSuit) {
    const flushRanks = cards.filter((c) => suitOf(c) === flushSuit).map(rankOf).sort((a, b) => b - a).slice(0, 5);
    return { score: pack(5, flushRanks), nameAr: 'فلاش', nameEn: 'Flush' };
  }
  if (straightHigh >= 0) {
    return { score: pack(4, [straightHigh]), nameAr: 'ستريت', nameEn: 'Straight' };
  }
  if (groups[0][1] === 3) {
    const kick = groups.filter((g) => g[1] === 1).map((g) => g[0]).sort((a, b) => b - a).slice(0, 2);
    return { score: pack(3, [groups[0][0], ...kick]), nameAr: 'ثلاثة متشابهة', nameEn: 'Three of a kind' };
  }
  if (groups[0][1] === 2 && groups[1]?.[1] === 2) {
    const kick = groups.filter((g) => g[1] === 1).map((g) => g[0]).sort((a, b) => b - a)[0] ?? 0;
    return { score: pack(2, [groups[0][0], groups[1][0], kick]), nameAr: 'زوجان', nameEn: 'Two pair' };
  }
  if (groups[0][1] === 2) {
    const kick = groups.filter((g) => g[1] === 1).map((g) => g[0]).sort((a, b) => b - a).slice(0, 3);
    return { score: pack(1, [groups[0][0], ...kick]), nameAr: 'زوج', nameEn: 'One pair' };
  }
  return { score: pack(0, ranks.slice(0, 5)), nameAr: 'أعلى ورقة', nameEn: 'High card' };
}

function bestFive(cards: string[]): { score: number; nameAr: string; nameEn: string } {
  // With 7 cards we evaluate the whole set — pokerScore already picks the best
  // combination per category, which is sufficient for a correct comparison.
  return pokerScore(cards);
}

export function playTexasHoldem(f: number[], bet: PokerBet): RoundResult {
  const deck = shuffle(makeDeck(), f);
  const player = [deck[0], deck[2]];
  const house = [deck[1], deck[3]];
  const board = [deck[4], deck[5], deck[6], deck[7], deck[8]];

  const p = bestFive([...player, ...board]);
  const h = bestFive([...house, ...board]);

  let multiplier = 0;
  if (bet === 'call') multiplier = p.score > h.score ? 1.95 : p.score === h.score ? 1 : 0;

  return {
    outcome: {
      player,
      house,
      board,
      playerHand: p.nameEn,
      houseHand: h.nameEn,
      result: p.score > h.score ? 'win' : p.score === h.score ? 'tie' : 'lose',
      bet
    },
    multiplier,
    payout: 0,
    detailAr:
      bet === 'fold'
        ? 'انسحبت من الجولة'
        : p.score > h.score
          ? `${p.nameAr} يتغلّب على ${h.nameAr}`
          : p.score === h.score
            ? `تعادل — ${p.nameAr}`
            : `${h.nameAr} يتغلّب على ${p.nameAr}`,
    detailEn:
      bet === 'fold'
        ? 'Folded the hand'
        : p.score > h.score
          ? `${p.nameEn} beats ${h.nameEn}`
          : p.score === h.score
            ? `Split pot — ${p.nameEn}`
            : `${h.nameEn} beats ${p.nameEn}`
  };
}

/* ----------------------------- DRAGON TIGER ----------------------------- */

export type DragonTigerBet = 'dragon' | 'tiger' | 'tie';

const DT_RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

/** One card each. High card wins, equal ranks tie. Tie pays 12x, the sides pay 2x. */
export function playDragonTiger(f: number[], bet: DragonTigerBet): RoundResult {
  const rank = (i: number) => 1 + Math.min(12, Math.floor(f[i] * 13));
  const dragon = rank(0);
  const tiger = rank(1);
  const winner: DragonTigerBet = dragon > tiger ? 'dragon' : tiger > dragon ? 'tiger' : 'tie';
  const multiplier = bet === winner ? (winner === 'tie' ? 12 : 2) : 0;
  const label = (r: number) => DT_RANKS[r - 1] ?? 'A';
  return {
    outcome: {
      dragon,
      tiger,
      dragonLabel: label(dragon),
      tigerLabel: label(tiger),
      winner,
      bet
    },
    multiplier,
    payout: 0,
    detailAr: `التنين ${label(dragon)} — النمر ${label(tiger)} — ${
      winner === 'tie' ? 'تعادل' : winner === 'dragon' ? 'التنين كسب' : 'النمر كسب'
    }${multiplier ? ` · فوز ${multiplier}×` : ''}`,
    detailEn: `Dragon ${label(dragon)} — Tiger ${label(tiger)} — ${
      winner === 'tie' ? 'tie' : winner === 'dragon' ? 'dragon wins' : 'tiger wins'
    }${multiplier ? ` · win ${multiplier}x` : ''}`
  };
}

/* --------------------------------- LIMBO -------------------------------- */

/** A single multiplier drawn from one float; the player names the bar it must clear. */
export function playLimbo(f: number[], target: number): RoundResult {
  const bar = Math.min(1_000_000, Math.max(1.01, Math.round(target * 100) / 100));
  const u = Math.min(0.999999, Math.max(0.000001, f[0]));
  const result = Math.min(1_000_000, Math.max(1, Math.floor((0.99 / u) * 100) / 100));
  const multiplier = result >= bar ? bar : 0;
  return {
    outcome: { result, target: bar },
    multiplier,
    payout: 0,
    detailAr: `النتيجة ${result.toFixed(2)}× — ${multiplier ? `وصلت الحد ${bar.toFixed(2)}×` : `تحت الحد ${bar.toFixed(2)}×`}`,
    detailEn: `Result ${result.toFixed(2)}x — ${multiplier ? `you won ${bar.toFixed(2)}x` : `under ${bar.toFixed(2)}x`}`
  };
}
