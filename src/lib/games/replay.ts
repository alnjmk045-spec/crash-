/**
 * FORTRESS V4.0 — verified arcade rounds.
 *
 * The browser used to play a round and then tell the server its score. That
 * made the score whatever the browser said. Now the browser sends what the
 * player DID (an input log) and the server plays the round again, headless,
 * with the same engine, the same fixed time step and the same seed. The score
 * comes from that replay. A score field sent by the client is never read.
 *
 * Both sides run the same `ArcadeRound` class, so there is one implementation
 * of "advance the game one step", not two that could drift apart.
 *
 * Seed: derived from the session token, which the server issued. It is not a
 * secret (replaying proves the inputs produce the score; it does not stop a
 * bot from playing well, which is a separate problem).
 */
import { z } from 'zod';
import { createEngine, type ArcadeGame, type EngineName, type Frame, type Input } from '@/lib/arcade';

export const STEP = 1 / 60;
export const MAX_STEPS = 60 * 60 * 10; // ten minutes of play
export const MAX_EVENTS = 30_000;
export const MIN_W = 240;
export const MAX_W = 2000;
export const MIN_H = 160;
export const MAX_H = 1400;

export const BIT = { up: 1, down: 2, left: 4, right: 8, fire: 16, pointerDown: 32 } as const;

export type StepInput = { mask: number; px: number; py: number };
/** [stepIndex, mask, pointerX, pointerY]: recorded only when the input changed. */
export type ReplayEvent = [number, number, number, number];
export type Replay = { w: number; h: number; steps: number; events: ReplayEvent[] };

export const replaySchema = z.object({
  w: z.number().min(MIN_W).max(MAX_W),
  h: z.number().min(MIN_H).max(MAX_H),
  steps: z.number().int().min(1).max(MAX_STEPS),
  events: z
    .array(
      z.tuple([
        z.number().int().min(0).max(MAX_STEPS),
        z.number().int().min(0).max(63),
        z.number().int().min(-5000).max(5000),
        z.number().int().min(-5000).max(5000)
      ])
    )
    .max(MAX_EVENTS)
});

/** Small deterministic hash of the token (FNV-1a), identical in the browser and on the server. */
export function seedFromToken(token: string): number {
  let h = 2166136261;
  for (let i = 0; i < token.length; i++) {
    h ^= token.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return (h % 2147483646) + 1;
}

export function makeRng(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function toInput(i: StepInput, into: Input): Input {
  into.up = (i.mask & BIT.up) !== 0;
  into.down = (i.mask & BIT.down) !== 0;
  into.left = (i.mask & BIT.left) !== 0;
  into.right = (i.mask & BIT.right) !== 0;
  into.fire = (i.mask & BIT.fire) !== 0;
  into.pointer.down = (i.mask & BIT.pointerDown) !== 0;
  into.pointer.x = i.px;
  into.pointer.y = i.py;
  return into;
}

/** A context that accepts any drawing call. The server never draws. */
function nullContext(): CanvasRenderingContext2D {
  const p: unknown = new Proxy(function () {}, {
    get: () => p,
    apply: () => p,
    set: () => true
  });
  return p as CanvasRenderingContext2D;
}

export type RoundOptions = { w: number; h: number; seed: number; maxScore: number };

export class ArcadeRound {
  readonly game: ArcadeGame;
  readonly frame: Frame;
  steps = 0;
  score = 0;
  over = false;
  readonly events: ReplayEvent[] = [];
  private last: StepInput = { mask: 0, px: 0, py: 0 };
  private readonly input: Input = {
    up: false, down: false, left: false, right: false, fire: false,
    pointer: { x: 0, y: 0, down: false }
  };

  constructor(engine: EngineName, readonly opts: RoundOptions, ctx?: CanvasRenderingContext2D) {
    const game = createEngine(engine);
    if (!game) throw new Error(`unknown engine ${engine}`);
    this.game = game;
    this.frame = {
      ctx: ctx ?? nullContext(),
      w: opts.w,
      h: opts.h,
      t: 0,
      dt: STEP,
      score: 0,
      setScore: (n) => {
        this.score = Math.max(0, Math.min(opts.maxScore, Math.round(n)));
      },
      over: () => {
        this.over = true;
      },
      input: this.input,
      rng: makeRng(opts.seed)
    };
    this.game.init(this.frame);
  }

  /** Advance one fixed step with the given input. Returns true once the round is over. */
  step(i: StepInput): boolean {
    if (this.over) return true;
    if (i.mask !== this.last.mask || i.px !== this.last.px || i.py !== this.last.py) {
      this.events.push([this.steps, i.mask, i.px, i.py]);
      this.last = { mask: i.mask, px: i.px, py: i.py };
    }
    toInput(i, this.input);
    this.frame.t += STEP;
    this.frame.dt = STEP;
    this.frame.score = this.score;
    this.game.update(this.frame);
    this.steps += 1;
    return this.over;
  }

  draw() {
    this.game.draw(this.frame);
  }

  replay(): Replay {
    return { w: this.opts.w, h: this.opts.h, steps: this.steps, events: this.events };
  }
}

export type VerifyResult =
  | { ok: true; score: number; steps: number }
  | { ok: false; code: string; message: string };

/**
 * Play the round again from the input log. The round must reach its own game
 * over inside the logged steps; a log that stops early proves nothing.
 */
export function verifyArcadeReplay(
  engine: EngineName,
  token: string,
  maxScore: number,
  raw: unknown
): VerifyResult {
  const parsed = replaySchema.safeParse(raw);
  if (!parsed.success) return { ok: false, code: 'BAD_REPLAY', message: 'سجل الجولة غير صالح' };
  const r = parsed.data;

  let prev = -1;
  for (const e of r.events) {
    if (e[0] < prev || e[0] >= r.steps) return { ok: false, code: 'BAD_REPLAY', message: 'سجل الجولة غير صالح' };
    prev = e[0];
  }

  const round = new ArcadeRound(engine, { w: r.w, h: r.h, seed: seedFromToken(token), maxScore });
  let cur: StepInput = { mask: 0, px: 0, py: 0 };
  let ei = 0;
  for (let s = 0; s < r.steps; s++) {
    while (ei < r.events.length && r.events[ei]![0] === s) {
      const e = r.events[ei]!;
      cur = { mask: e[1], px: e[2], py: e[3] };
      ei++;
    }
    if (round.step(cur)) break;
  }
  if (!round.over) return { ok: false, code: 'ROUND_NOT_FINISHED', message: 'الجولة لم تنتهِ في السجل المرسل' };
  // Steps actually played must equal what the client claimed, or the log has trailing junk.
  if (round.steps !== r.steps) return { ok: false, code: 'BAD_REPLAY', message: 'سجل الجولة غير صالح' };
  return { ok: true, score: round.score, steps: round.steps };
}

/** A round of N steps cannot have taken less than N/60 s of real time. */
export function playedTimeIsPlausible(steps: number, elapsedMs: number, slackMs = 3000): boolean {
  return steps * STEP * 1000 <= elapsedMs + slackMs;
}
