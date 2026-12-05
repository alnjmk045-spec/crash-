import { describe, expect, it } from 'vitest';
import {
  SLOT_PAYS,
  TOWER_LEVELS,
  floats,
  playCraps,
  playHiLo,
  playLimbo,
  playPoker,
  playSlots,
  playTower
} from '../src/lib/club/games';
import { CLUB_GAMES, findClubGame } from '../src/lib/club/catalog';
import { PAID_TOURNAMENTS_APPROVED } from '../src/lib/club/tournaments';

/** Each one-shot round consumes up to 64 floats, matching playClubRound. */
const WIDTH = 64;

function stream(n: number, seed = 'v41-server', client = 'v41-client'): number[] {
  return floats(seed, client, 0, n);
}

function rtp(runs: number, fn: (f: number[]) => number, stake = 1000): number {
  const f = stream(runs * WIDTH);
  let paid = 0;
  for (let i = 0; i < runs; i++) paid += fn(f.slice(i * WIDTH, i * WIDTH + WIDTH));
  return paid / (runs * stake);
}

/** Every shipped game must land inside a believable 94%–99% band. */
function expectFair(value: number, label: string) {
  expect(value, `${label} RTP ${value.toFixed(4)}`).toBeGreaterThan(0.94);
  expect(value, `${label} RTP ${value.toFixed(4)}`).toBeLessThan(0.99);
}

describe('V4.1 game engines — provable RTP bands', () => {
  it('limbo pays exactly stake x target on a hit', () => {
    // f = 0.5 -> crash point 1.94x
    expect(playLimbo([0.5], 1000, { target: 1.5 }).payout).toBe(1500);
    expect(playLimbo([0.5], 1000, { target: 2 }).payout).toBe(0);
    // f = 0.999 -> crash point 970x
    expect(playLimbo([0.999], 1000, { target: 100 }).payout).toBe(100_000);
  });

  it('limbo returns about 97% at every target (crash-style variance)', () => {
    for (const target of [1.5, 2, 5, 10, 100]) {
      const value = rtp(60_000, (f) => playLimbo(f, 1000, { target }).payout);
      expect(value, `limbo x${target} RTP ${value.toFixed(4)}`).toBeGreaterThan(0.93);
      expect(value, `limbo x${target} RTP ${value.toFixed(4)}`).toBeLessThan(1.02);
    }
  });

  it('limbo clamps the target into the legal window', () => {
    const low = playLimbo([0], 1000, { target: 0.2 });
    expect(low.outcome?.target).toBe(1.01);
    const high = playLimbo([0.999999], 1000, { target: 5000 });
    expect(high.outcome?.target).toBe(1000);
  });

  it('tower applies the house edge once, not per floor', () => {
    for (const difficulty of ['easy', 'medium', 'hard'] as const) {
      for (const levels of [1, 3, 5]) {
        const value = rtp(60_000, (f) => playTower(f, 1000, { difficulty, levels }).payout);
        expectFair(value, `tower ${difficulty}/${levels}`);
      }
    }
  });

  it('tower never pays a busted climb', () => {
    // A zero float always busts the first floor on every difficulty.
    for (const difficulty of ['easy', 'medium', 'hard'] as const) {
      const r = playTower([0, 0, 0, 0], 1000, { difficulty, levels: 5 });
      expect(r.payout).toBe(0);
      expect(r.multiplier).toBe(0);
    }
  });

  it('hi-lo pays the fair odds minus the edge', () => {
    const higher = rtp(60_000, (f) => playHiLo(f, 1000, { guess: 'higher' }).payout);
    const lower = rtp(60_000, (f) => playHiLo(f, 1000, { guess: 'lower' }).payout);
    expectFair(higher, 'hi-lo higher');
    expectFair(lower, 'hi-lo lower');
  });

  it('hi-lo refunds an impossible guess instead of confiscating the stake', () => {
    // Find a deal whose first card is an ace (no lower card exists).
    const f = stream(200 * WIDTH);
    let checked = 0;
    for (let i = 0; i < 200; i++) {
      const slice = f.slice(i * WIDTH, i * WIDTH + WIDTH);
      const r = playHiLo(slice, 1000, { guess: 'lower' });
      if (r.outcome?.void) {
        expect(r.payout).toBe(1000);
        expect(r.multiplier).toBe(1);
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(0);
  });

  it('craps pass line pays even money at roughly 98.6%', () => {
    const value = rtp(80_000, (f) => playCraps(f, 1000, {}).payout);
    expectFair(value, 'craps');
  });

  it('three-card poker sits near 95.6%', () => {
    const value = rtp(80_000, (f) => playPoker(f, 1000, {}).payout);
    expectFair(value, 'poker');
  });

  it('slots sit near 95.5%', () => {
    const value = rtp(120_000, (f) => playSlots(f, 1000, {}).payout);
    expectFair(value, 'slots');
  });
});

describe('V4.1 paytables and tables', () => {
  it('tower survival odds are strictly decreasing with difficulty', () => {
    const easy = TOWER_LEVELS.easy.safe / TOWER_LEVELS.easy.total;
    const medium = TOWER_LEVELS.medium.safe / TOWER_LEVELS.medium.total;
    const hard = TOWER_LEVELS.hard.safe / TOWER_LEVELS.hard.total;
    expect(easy).toBeGreaterThan(medium);
    expect(medium).toBeGreaterThan(hard);
  });

  it('poker only ever pays from the published paytable', () => {
    const allowed = new Set([0, 1, 1.3, 3.3, 5.2, 21, 27.5]);
    const f = stream(400 * WIDTH);
    for (let i = 0; i < 400; i++) {
      const r = playPoker(f.slice(i * WIDTH, i * WIDTH + WIDTH), 1000, {});
      expect(allowed.has(r.multiplier), `unexpected multiplier ${r.multiplier}`).toBe(true);
      expect(r.payout).toBe(Math.floor(1000 * r.multiplier));
    }
  });

  it('slot payouts rise with symbol rarity', () => {
    const order = ['cherry', 'lemon', 'bell', 'bar', 'seven', 'diamond'];
    for (let i = 1; i < order.length; i++) {
      expect(SLOT_PAYS[order[i]]).toBeGreaterThan(SLOT_PAYS[order[i - 1]]);
    }
  });
});

describe('V4.1 catalog wiring', () => {
  it('registers all six new games with bilingual copy and an RTP', () => {
    for (const slug of ['limbo', 'tower', 'hi-lo', 'craps', 'poker', 'slots']) {
      const game = findClubGame(slug);
      expect(game, slug).toBeTruthy();
      expect(game!.titleAr.length).toBeGreaterThan(0);
      expect(game!.titleEn.length).toBeGreaterThan(0);
      expect(game!.rulesAr.length).toBeGreaterThan(0);
      expect(game!.rulesEn.length).toBeGreaterThan(0);
      expect(game!.rtpValue).toBeGreaterThan(0.94);
      expect(game!.rtpValue).toBeLessThan(0.99);
    }
  });

  it('exposes a SLOTS category that actually contains the slot game', () => {
    const slots = CLUB_GAMES.filter((g) => g.category === 'SLOTS');
    expect(slots.map((g) => g.slug)).toContain('slots');
  });

  it('ships exactly sixteen games', () => {
    expect(CLUB_GAMES.length).toBe(16);
  });
});

describe('V4.1 tournaments — paid tier stays closed', () => {
  it('keeps paid tournaments disabled until an explicit approval lands', () => {
    expect(PAID_TOURNAMENTS_APPROVED).toBe(false);
  });
});
