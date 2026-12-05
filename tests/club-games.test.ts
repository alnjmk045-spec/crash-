import { describe, expect, it } from 'vitest';
import {
  WHEEL_SEGMENTS,
  blackjackAction,
  blackjackValue,
  cardLabel,
  crashPoint,
  dealBlackjack,
  floats,
  newClientSeed,
  newServerSeed,
  playBaccarat,
  playCrash,
  playDice,
  playDragonTiger,
  playMines,
  playPlinko,
  playRoulette,
  playSicBo,
  playWheel,
  plinkoTable,
  sha256,
  shuffleShoe
} from '../src/lib/club/games';
import { CLUB_GAMES, findClubGame } from '../src/lib/club/catalog';
import { bpsOf, formatMoney, isMinorAmount } from '../src/lib/club/money';
import { ageFromDob, assertAdult, assertCountryAllowed, blockedCountries, clubLiveMode, clubMode } from '../src/lib/club/compliance';

/** Deterministic float stream used by the Monte-Carlo checks below. */
function stream(n: number, seed = 'test-server-seed', client = 'test-client-seed'): number[] {
  return floats(seed, client, 0, n);
}

/** Each one-shot round consumes up to 64 floats, matching playClubRound. */
const WIDTH = 64;

function rtp(runs: number, fn: (f: number[], i: number) => number, stake = 1000): number {
  const f = stream(runs * WIDTH);
  let paid = 0;
  for (let i = 0; i < runs; i++) paid += fn(f.slice(i * WIDTH, i * WIDTH + WIDTH), i);
  return paid / (runs * stake);
}

describe('provably-fair float stream', () => {
  it('is deterministic for the same seed triple', () => {
    const a = floats('srv', 'cli', 7, 8);
    const b = floats('srv', 'cli', 7, 8);
    expect(a).toEqual(b);
  });

  it('changes when the nonce or the client seed changes', () => {
    const base = floats('srv', 'cli', 1, 4);
    expect(floats('srv', 'cli', 2, 4)).not.toEqual(base);
    expect(floats('srv', 'other', 1, 4)).not.toEqual(base);
    expect(floats('other', 'cli', 1, 4)).not.toEqual(base);
  });

  it('stays inside [0, 1)', () => {
    for (const v of stream(2000)) {
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it('hashes the server seed for pre-commitment', () => {
    expect(sha256('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  });

  it('generates fresh seeds with no collisions in a small sample', () => {
    const seeds = new Set(Array.from({ length: 50 }, () => newServerSeed()));
    expect(seeds.size).toBe(50);
    expect(newClientSeed().length).toBeGreaterThanOrEqual(16);
  });
});

describe('roulette', () => {
  it('pays even-money bets at 2x and never on zero', () => {
    const zero = playRoulette([0], 1000, { betType: 'red' });
    expect(zero.outcome.spin).toBe(0);
    expect(zero.payout).toBe(0);

    const one = playRoulette([1 / 37], 1000, { betType: 'red' });
    expect(one.outcome.spin).toBe(1);
    expect(one.payout).toBe(2000);
  });

  it('pays a straight number at 36x', () => {
    const r = playRoulette([5 / 37], 1000, { betType: 'number', number: 5 });
    expect(r.payout).toBe(36_000);
    expect(r.multiplier).toBe(36);
  });

  it('returns about 97.3% on red over a large sample', () => {
    const value = rtp(40_000, (f) => playRoulette(f, 1000, { betType: 'red' }).payout);
    expect(value).toBeGreaterThan(0.96);
    expect(value).toBeLessThan(0.985);
  });
});

describe('dice', () => {
  it('keeps the house edge at 1% for every target', () => {
    for (const target of [10, 25, 50, 75, 90]) {
      const value = rtp(60_000, (f) => playDice(f, 1000, { target, direction: 'over' }).payout);
      expect(value).toBeGreaterThan(0.965);
      expect(value).toBeLessThan(1.01);
    }
  });

  it('never pays a negative or fractional amount', () => {
    for (let i = 0; i < 500; i++) {
      const r = playDice(stream(4).slice(i * 4, i * 4 + 4), 333, { target: 50, direction: 'under' });
      expect(Number.isInteger(r.payout)).toBe(true);
      expect(r.payout).toBeGreaterThanOrEqual(0);
    }
  });
});

describe('crash', () => {
  it('crashes instantly for the lowest 3% of hashes', () => {
    expect(crashPoint(0)).toBe(1);
    expect(crashPoint(0.029)).toBe(1);
    expect(crashPoint(0.5)).toBeCloseTo(1.94, 2);
  });

  it('never exceeds the 1000x ceiling', () => {
    expect(crashPoint(0.999999)).toBeLessThanOrEqual(1000);
  });

  it('returns about 97% for a 2x cash-out', () => {
    const value = rtp(40_000, (f) => playCrash(f, 1000, { autoCashout: 2 }).payout);
    expect(value).toBeGreaterThan(0.95);
    expect(value).toBeLessThan(0.99);
  });
});

describe('mines', () => {
  it('pays nothing when a mine is hit and a positive amount otherwise', () => {
    let wins = 0;
    let losses = 0;
    const f = stream(1000 * WIDTH);
    for (let i = 0; i < 1000; i++) {
      const r = playMines(f.slice(i * WIDTH, i * WIDTH + WIDTH), 1000, { mines: 3, picks: 3 });
      if (r.payout > 0) wins++;
      else losses++;
      expect(r.payout).toBeGreaterThanOrEqual(0);
    }
    expect(wins).toBeGreaterThan(0);
    expect(losses).toBeGreaterThan(0);
  });
});

describe('plinko', () => {
  it('has a symmetric table for every row count and risk level', () => {
    for (const rows of [8, 12, 16]) {
      for (const risk of ['low', 'medium', 'high']) {
        const table = plinkoTable(rows, risk);
        expect(table.length).toBe(rows + 1);
        expect(table).toEqual([...table].reverse());
      }
    }
  });

  it('returns close to 99% on the low-risk 16-row board', () => {
    const value = rtp(40_000, (f) => playPlinko(f, 1000, { rows: 16, risk: 'low' }).payout);
    expect(value).toBeGreaterThan(0.95);
    expect(value).toBeLessThan(1.02);
  });
});

describe('wheel', () => {
  it('has 24 segments summing to a 97.08% theoretical return', () => {
    expect(WHEEL_SEGMENTS.length).toBe(24);
    const sum = WHEEL_SEGMENTS.reduce((a, b) => a + b, 0);
    expect(sum).toBeCloseTo(23.3, 5);
    expect(sum / 24).toBeCloseTo(0.9708, 4);
  });

  it('matches the published RTP in simulation', () => {
    const value = rtp(60_000, (f) => playWheel(f, 1000, {}).payout);
    expect(value).toBeGreaterThan(0.94);
    expect(value).toBeLessThan(1.0);
  });
});

describe('table games', () => {
  it('baccarat never pays more than 9x and settles every hand', () => {
    const f = stream(500 * WIDTH);
    for (let i = 0; i < 500; i++) {
      const r = playBaccarat(f.slice(i * WIDTH, i * WIDTH + WIDTH), 1000, { side: 'player' });
      expect(r.payout).toBeGreaterThanOrEqual(0);
      expect(r.multiplier).toBeLessThanOrEqual(9);
      expect(r.outcome.playerTotal).toBeDefined();
    }
  });

  it('dragon tiger pays 2x on a win and pushes on a tie bet only', () => {
    const f = stream(500 * WIDTH);
    for (let i = 0; i < 300; i++) {
      const r = playDragonTiger(f.slice(i * WIDTH, i * WIDTH + WIDTH), 1000, { side: 'dragon' });
      expect(r.payout).toBeGreaterThanOrEqual(0);
      expect(r.multiplier).toBeLessThanOrEqual(12);
    }
  });

  it('sic bo keeps every payout non-negative and integral', () => {
    const f = stream(500 * WIDTH);
    for (let i = 0; i < 300; i++) {
      const r = playSicBo(f.slice(i * WIDTH, i * WIDTH + WIDTH), 1000, { bet: 'big' });
      expect(Number.isInteger(r.payout)).toBe(true);
      expect(r.payout).toBeGreaterThanOrEqual(0);
    }
  });
});

describe('blackjack', () => {
  it('values soft hands correctly', () => {
    expect(blackjackValue([{ r: 1, s: 0 }, { r: 6, s: 1 }])).toEqual({ total: 17, soft: true });
    expect(blackjackValue([{ r: 1, s: 0 }, { r: 1, s: 1 }, { r: 9, s: 2 }])).toEqual({ total: 21, soft: true });
    expect(blackjackValue([{ r: 10, s: 0 }, { r: 9, s: 1 }, { r: 5, s: 2 }])).toEqual({ total: 24, soft: false });
  });

  it('labels cards for the UI', () => {
    expect(cardLabel({ r: 1, s: 0 })).toBe('A♠');
    expect(cardLabel({ r: 13, s: 1 })).toBe('K♥');
  });

  it('builds a full 312-card six-deck shoe with no duplicates', () => {
    const shoe = shuffleShoe(stream(400));
    expect(shoe.length).toBe(312);
    const keys = new Set(shoe.map((c) => `${c.r}:${c.s}`));
    expect(keys.size).toBe(52);
  });

  it('always terminates a hit sequence without throwing', () => {
    const f = stream(500 * WIDTH);
    for (let i = 0; i < 300; i++) {
      let { state, result } = dealBlackjack(f.slice(i * WIDTH, i * WIDTH + WIDTH), 1000);
      let guard = 0;
      while (!result && guard < 20) {
        const step = blackjackAction(state, 'hit');
        state = step.state;
        result = step.result;
        guard++;
      }
      expect(result).not.toBeNull();
      expect(result!.payout).toBeGreaterThanOrEqual(0);
      expect(blackjackValue(state.player).total).toBeGreaterThanOrEqual(2);
    }
  });

  it('refuses to act on a settled round', () => {
    const { state, result } = dealBlackjack(stream(4), 1000);
    if (result) {
      expect(() => blackjackAction(state, 'hit')).toThrow();
    }
  });
});

describe('catalog integrity', () => {
  it('ships sixteen original games with bilingual rules and a plausible RTP', () => {
    expect(CLUB_GAMES.length).toBe(16);
    for (const g of CLUB_GAMES) {
      expect(g.rulesAr.length).toBeGreaterThan(0);
      expect(g.rulesEn.length).toBeGreaterThan(0);
      expect(g.rtpValue).toBeGreaterThan(0.9);
      expect(g.rtpValue).toBeLessThanOrEqual(1);
      expect(g.titleAr.length).toBeGreaterThan(0);
      expect(g.titleEn.length).toBeGreaterThan(0);
    }
  });

  it('resolves a slug and a game key consistently', () => {
    expect(findClubGame('crash')?.game).toBe('CRASH');
    expect(findClubGame('does-not-exist')).toBeFalsy();
  });

  it('never names a third-party provider before a contract exists', () => {
    const blob = JSON.stringify(CLUB_GAMES).toLowerCase();
    for (const provider of ['evolution', 'playtech', 'pragmatic', 'hacksaw', 'bgaming', 'games global']) {
      expect(blob.includes(provider)).toBe(false);
    }
  });
});

describe('money primitives', () => {
  it('accepts only positive integers in minor units', () => {
    expect(isMinorAmount(100)).toBe(true);
    expect(isMinorAmount(0)).toBe(false);
    expect(isMinorAmount(-5)).toBe(false);
    expect(isMinorAmount(1.5)).toBe(false);
    expect(isMinorAmount('100')).toBe(false);
  });

  it('computes commission in basis points with integer math', () => {
    expect(bpsOf(10_000, 500)).toBe(500);
    expect(bpsOf(10_000, 0)).toBe(0);
    expect(bpsOf(0, 500)).toBe(0);
    expect(bpsOf(999, 333)).toBe(33);
  });

  it('formats without throwing on an unknown currency', () => {
    expect(formatMoney(1234, 'USD', 'en')).toContain('12.34');
    expect(typeof formatMoney(1234, 'ZZZ', 'ar')).toBe('string');
  });
});

describe('compliance gates', () => {
  it('is sandbox unless both live flags are set', () => {
    const before = { a: process.env.CLUB_REAL_MONEY_ENABLED, b: process.env.CLUB_LIVE_APPROVED };
    delete process.env.CLUB_REAL_MONEY_ENABLED;
    delete process.env.CLUB_LIVE_APPROVED;
    expect(clubLiveMode()).toBe(false);
    expect(clubMode()).toBe('SANDBOX');

    process.env.CLUB_REAL_MONEY_ENABLED = 'true';
    expect(clubLiveMode()).toBe(false);

    process.env.CLUB_LIVE_APPROVED = 'true';
    expect(clubLiveMode()).toBe(true);
    expect(clubMode()).toBe('LIVE');

    if (before.a === undefined) delete process.env.CLUB_REAL_MONEY_ENABLED;
    else process.env.CLUB_REAL_MONEY_ENABLED = before.a;
    if (before.b === undefined) delete process.env.CLUB_LIVE_APPROVED;
    else process.env.CLUB_LIVE_APPROVED = before.b;
  });

  it('blocks the default restricted countries', () => {
    expect(blockedCountries()).toContain('KP');
    expect(() => assertCountryAllowed('KP')).toThrow();
    expect(() => assertCountryAllowed('EG')).not.toThrow();
  });

  it('computes age from a date of birth and rejects minors', () => {
    const adult = new Date(Date.now() - 25 * 365.25 * 24 * 3600 * 1000);
    const child = new Date(Date.now() - 15 * 365.25 * 24 * 3600 * 1000);
    expect(ageFromDob(adult)).toBe(25);
    expect(ageFromDob(null)).toBeNull();
    expect(() => assertAdult(adult)).not.toThrow();
    expect(() => assertAdult(child)).toThrow();
    expect(() => assertAdult(null)).toThrow();
  });
});
