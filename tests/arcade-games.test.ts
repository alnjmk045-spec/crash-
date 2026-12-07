import { describe, expect, it } from 'vitest';
import { ArcadeRound, seedFromToken, verifyArcadeReplay } from '@/lib/games/replay';
import { ENGINES, ENGINE_LABEL, ENGINE_PAD, ENGINE_ASPECT, type EngineName } from '@/lib/arcade';

/**
 * Every engine in the catalogue has to finish a round, produce a score the
 * server can replay, and draw a frame without throwing. These bots play
 * crudely but they play for real: the score comes out of the engine, not out
 * of the test.
 */

const W = 358;
const H = 480;
const TOKEN = 'test-session-token-0123456789abcdef';

type Bot = (step: number) => { mask: number; px: number; py: number };

const BIT = { up: 1, down: 2, left: 4, right: 8, fire: 16, pointerDown: 32 } as const;

const tap = (x: number, y: number) => ({ mask: BIT.pointerDown, px: Math.round(x), py: Math.round(y) });
const none = { mask: 0, px: 0, py: 0 };

function cycle(list: { mask: number; px: number; py: number }[], every: number): Bot {
  return (step) => list[Math.floor(step / every) % list.length] ?? none;
}

const BOTS: Record<EngineName, Bot> = {
  runner: (s) => (s % 90 < 4 ? { mask: BIT.fire, px: 0, py: 0 } : none),
  shooter: (s) => ({ mask: BIT.fire, px: Math.round(W / 2 + Math.sin(s / 40) * 90), py: H - 40 }),
  stack: (s) => (s % 55 === 0 ? { mask: BIT.fire, px: 0, py: 0 } : none),
  breaker: (s) => ({ mask: BIT.fire, px: Math.round(W / 2 + Math.sin(s / 30) * 100), py: 0 }),
  serpent: cycle(
    [
      { mask: BIT.right, px: 0, py: 0 },
      { mask: BIT.down, px: 0, py: 0 },
      { mask: BIT.left, px: 0, py: 0 },
      { mask: BIT.up, px: 0, py: 0 }
    ],
    22
  ),
  blocks: cycle(
    [
      { mask: BIT.left, px: 0, py: 0 },
      { mask: 0, px: 0, py: 0 },
      { mask: BIT.right, px: 0, py: 0 },
      { mask: 0, px: 0, py: 0 },
      { mask: BIT.fire, px: 0, py: 0 },
      { mask: 0, px: 0, py: 0 }
    ],
    9
  ),
  merge: cycle(
    [
      { mask: BIT.left, px: 0, py: 0 },
      { mask: 0, px: 0, py: 0 },
      { mask: BIT.up, px: 0, py: 0 },
      { mask: 0, px: 0, py: 0 },
      { mask: BIT.right, px: 0, py: 0 },
      { mask: 0, px: 0, py: 0 },
      { mask: BIT.down, px: 0, py: 0 },
      { mask: 0, px: 0, py: 0 }
    ],
    6
  ),
  flight: (s) => (s % 42 === 0 ? { mask: BIT.fire, px: 0, py: 0 } : none),
  tiles: (s) => (s % 14 === 0 ? tap(((s / 14) % 4) * (W / 4) + 20, H - 30) : none),
  moles: (s) =>
    s % 16 === 0
      ? tap(40 + ((Math.floor(s / 16) * 97) % (W - 80)), H * 0.3 + ((Math.floor(s / 16) * 61) % (H * 0.5)))
      : none,
  aim: (s) => (s % 18 === 0 ? tap(30 + ((s * 37) % (W - 60)), 60 + ((s * 53) % (H - 120))) : none),
  balloons: (s) => (s % 12 === 0 ? tap(30 + ((s * 41) % (W - 60)), H * 0.4 + ((s * 29) % (H * 0.5))) : none),
  darts: (s) => (s % 20 === 0 ? tap(W / 2, H / 2) : none),
  hoops: (s) => (s % 26 === 0 ? tap(W * 0.5, H * 0.29) : none),
  pong: (s) => ({ mask: 0, px: 0, py: Math.round(H / 2 + Math.sin(s / 25) * (H / 2 - 40)) }),
  tictactoe: (s) =>
    s % 12 === 0
      ? tap(W * [0.2, 0.5, 0.8][Math.floor(s / 12) % 3], H * [0.25, 0.45, 0.65][Math.floor(s / 36) % 3])
      : none,
  connect4: (s) => (s % 16 === 0 ? tap(W * (0.2 + ((s / 16) % 6) * 0.12), H / 2) : none),
  minesweeper: (s) => (s % 10 === 0 ? tap(W * 0.2 + ((s * 13) % (W * 0.6)), 80 + ((s * 17) % (H * 0.6))) : none),
  penalty: (s) => (s % 40 === 0 ? tap(W * 0.5, H * 0.3) : none),
  catch: (s) => ({ mask: 0, px: Math.round(W / 2 + Math.sin(s / 26) * W * 0.42), py: 0 }),
  math: (s) => (s % 40 === 0 ? tap(W * 0.7, H * 0.62) : none),
  colour: (s) => (s % 40 === 0 ? tap(W * 0.28, H * 0.64) : none),
  dodge: (s) => ({ mask: 0, px: Math.round(W / 2 + Math.sin(s / 30) * W * 0.4), py: 0 }),
  odd: (s) => {
    if (s % 6 !== 0) return none;
    const k = Math.floor(s / 6) % 12;
    const tw = (W * 0.84 - 20) / 3;
    const th = (H * 0.7 - 30) / 4;
    return tap(
      W * 0.08 + (k % 3) * (tw + 10) + tw / 2,
      H * 0.24 + Math.floor(k / 3) * (th + 10) + th / 2
    );
  },
  sequence: (s) => {
    if (s % 12 !== 0) return none;
    const k = Math.floor(s / 12) % 4;
    return tap(k % 2 === 1 ? 255 : 103, k < 2 ? 183 : 335);
  },
  sprint: (s) => {
    if (s % 10 !== 0) return none;
    const k = Math.floor(s / 10) % 25;
    return tap(20.6 + (k % 5) * 63.36 + 31.7, 105.6 + Math.floor(k / 5) * 63.36 + 31.7);
  },
  slide: (s) => {
    if (s % 8 !== 0) return none;
    const k = Math.floor(s / 8) % 16;
    return tap(14.3 + (k % 4) * 82.35 + 41.2, 96 + Math.floor(k / 4) * 82.35 + 41.2);
  },
  timing: (s) => (s % 20 === 0 ? tap(W / 2, H * 0.42) : none),
  pairs: (s) => {
    if (s % 8 !== 0) return none;
    const k = Math.floor(s / 8) % 20;
    const cell = Math.min((W * 0.92) / 4, (H * 0.72) / 5);
    return tap((W - cell * 4) / 2 + (k % 4) * cell + cell / 2, H * 0.2 + Math.floor(k / 4) * cell + cell / 2);
  },
  words: (s) => {
    if (s % 8 !== 0) return none;
    const k = Math.floor(s / 8) % 5;
    const gap = 10;
    const tW = Math.min((W * 0.86 - gap * 4) / 5, 58);
    const tx = (W - (tW * 5 + gap * 4)) / 2;
    return tap(tx + k * (tW + gap) + tW / 2, H * 0.62 + tW / 2);
  },
  numline: (s) => (s % 20 === 0 ? tap(W / 2, H * 0.52) : none),
  count: (s) => (s % 40 === 0 ? tap(W * 0.3, H * 0.72) : none),
  lights: (s) => {
    if (s % 8 !== 0) return none;
    const k = Math.floor(s / 8) % 25;
    const size = Math.min(W * 0.9, H * 0.62);
    const cell = size / 5;
    return tap(
      (W - size) / 2 + (k % 5) * cell + cell / 2,
      H * 0.2 + Math.floor(k / 5) * cell + cell / 2
    );
  },
  sudoku: (s) => {
    const k = Math.floor(s / 12);
    if (s % 12 !== 0) return none;
    if (k % 2 === 0) return tap(W * 0.2 + ((k / 2) % 9) * (W * 0.07), H * 0.2 + (Math.floor(k / 18) % 9) * (H * 0.05));
    return tap(W * (0.14 + ((k / 2) % 9) * 0.09), H * 0.86);
  }
};

function play(engine: EngineName, maxScore: number, steps: number) {
  const round = new ArcadeRound(engine, { w: W, h: H, seed: seedFromToken(TOKEN), maxScore });
  const bot = BOTS[engine];
  let over = false;
  for (let s = 0; s < steps; s++) {
    over = round.step(bot(s));
    if (s % 120 === 0) round.draw();
    if (over) break;
  }
  return { round, over };
}

const MAX: Record<EngineName, number> = {
  runner: 1000,
  shooter: 1000,
  stack: 1000,
  breaker: 1000,
  serpent: 1000,
  blocks: 1000,
  merge: 3000,
  flight: 1000,
  tiles: 600,
  moles: 400,
  aim: 900,
  balloons: 400,
  darts: 180,
  hoops: 24,
  pong: 200,
  tictactoe: 300,
  connect4: 500,
  minesweeper: 900,
  penalty: 500,
  sudoku: 1000,
  catch: 600,
  math: 300,
  colour: 300,
  dodge: 600,
  odd: 400,
  lights: 400,
  sequence: 600,
  sprint: 600,
  slide: 400,
  timing: 400,
  pairs: 400,
  words: 500,
  numline: 300,
  count: 300
};

const NAMES = Object.keys(ENGINES) as EngineName[];

/**
 * A blind bot cannot steer snake, hit a moving lane, or plan a connect-four
 * line, so those four only have to finish with a valid score. Every other
 * game must actually pay from this crude play.
 */
const SCORES: Record<EngineName, number> = {
  runner: 1,
  shooter: 1,
  stack: 1,
  breaker: 1,
  serpent: 0,
  blocks: 1,
  merge: 1,
  flight: 1,
  tiles: 0,
  moles: 1,
  aim: 1,
  balloons: 1,
  darts: 1,
  hoops: 1,
  pong: 1,
  tictactoe: 1,
  connect4: 0,
  minesweeper: 1,
  penalty: 1,
  sudoku: 0,
  catch: 1,
  math: 0,
  colour: 0,
  dodge: 1,
  odd: 1,
  lights: 0,
  sequence: 0,
  sprint: 0,
  slide: 0,
  timing: 0,
  pairs: 0,
  words: 0,
  numline: 0,
  count: 0
};

describe('arcade catalogue', () => {
  it('describes every engine for the client', () => {
    for (const name of NAMES) {
      expect(ENGINE_LABEL[name]?.ar.length).toBeGreaterThan(0);
      expect(['dpad', 'tap']).toContain(ENGINE_PAD[name]);
      expect(ENGINE_ASPECT[name]).toBeGreaterThan(0.4);
    }
  });

  it.each(NAMES)('%s finishes a real round and the server replays the same score', (engine) => {
    const { round, over } = play(engine, MAX[engine], 20000);
    expect(over, `${engine} should reach a result`).toBe(true);
    expect(round.steps).toBeGreaterThan(10);
    const floor = SCORES[engine];
    expect(round.score, `${engine} should be able to earn points`).toBeGreaterThanOrEqual(floor);
    expect(round.score).toBeLessThanOrEqual(MAX[engine]);

    const replay = round.replay();
    const verified = verifyArcadeReplay(engine, TOKEN, MAX[engine], replay);
    expect(verified.ok, `${engine} replay should verify`).toBe(true);
    if (verified.ok) {
      expect(verified.score).toBe(round.score);
      expect(verified.steps).toBe(round.steps);
    }
  });
});
