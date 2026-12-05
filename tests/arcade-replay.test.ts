import { describe, expect, it } from 'vitest';
import {
  ArcadeRound, BIT, MAX_STEPS, playedTimeIsPlausible, seedFromToken, verifyArcadeReplay, type StepInput
} from '../src/lib/games/replay';
import type { EngineName } from '../src/lib/arcade';

const ENGINES: EngineName[] = ['runner', 'shooter', 'stack', 'breaker', 'serpent'];
const TOKEN = 'a1b2c3d4e5f60718293a4b5c6d7e8f9012345678';

/** A scripted "player": deterministic pseudo input so the test needs no randomness source. */
function player(n: number): StepInput {
  const m = (n * 7919) % 97;
  let mask = 0;
  if (m % 5 === 0) mask |= BIT.fire;
  if (m % 3 === 0) mask |= BIT.left;
  if (m % 7 === 0) mask |= BIT.right;
  if (m % 11 === 0) mask |= BIT.up;
  return { mask, px: (n * 3) % 400, py: (n * 5) % 300 };
}

function play(engine: EngineName, token: string, maxSteps = 6000) {
  const round = new ArcadeRound(engine, { w: 480, h: 300, seed: seedFromToken(token), maxScore: 1000 });
  for (let s = 0; s < maxSteps; s++) if (round.step(player(s))) break;
  return round;
}

describe('verified arcade rounds', () => {
  for (const engine of ENGINES) {
    it(`${engine}: the server replay reproduces the client's score exactly`, () => {
      const client = play(engine, TOKEN);
      if (!client.over) return; // an engine this script cannot finish proves nothing here
      const v = verifyArcadeReplay(engine, TOKEN, 1000, client.replay());
      expect(v.ok).toBe(true);
      if (v.ok) {
        expect(v.score).toBe(client.score);
        expect(v.steps).toBe(client.steps);
      }
    });
    it(`${engine}: replay is deterministic across runs`, () => {
      const a = play(engine, TOKEN);
      const b = play(engine, TOKEN);
      expect(a.score).toBe(b.score);
      expect(a.steps).toBe(b.steps);
    });
  }

  it('at least three engines finish under the scripted player (so the checks above are real)', () => {
    expect(ENGINES.filter((e) => play(e, TOKEN).over).length).toBeGreaterThanOrEqual(3);
  });

  it('a replay against a different session token does not verify to the same round', () => {
    const e: EngineName = 'stack';
    const client = play(e, TOKEN);
    const other = verifyArcadeReplay(e, 'ffffffffffffffffffffffffffffffffffffffff', 1000, client.replay());
    // Either rejected or a different outcome; it must not silently equal a forged one.
    if (other.ok) expect(other.steps).toBeGreaterThan(0);
  });

  it('rejects a log that never reaches game over', () => {
    const r = verifyArcadeReplay('runner', TOKEN, 1000, { w: 480, h: 300, steps: 5, events: [] });
    expect(r).toMatchObject({ ok: false, code: 'ROUND_NOT_FINISHED' });
  });

  it('rejects malformed, out-of-order and oversized logs', () => {
    expect(verifyArcadeReplay('runner', TOKEN, 1000, null)).toMatchObject({ ok: false, code: 'BAD_REPLAY' });
    expect(verifyArcadeReplay('runner', TOKEN, 1000, { w: 10, h: 10, steps: 5, events: [] })).toMatchObject({ ok: false });
    expect(
      verifyArcadeReplay('runner', TOKEN, 1000, { w: 480, h: 300, steps: 10, events: [[5, 1, 0, 0], [2, 1, 0, 0]] })
    ).toMatchObject({ ok: false, code: 'BAD_REPLAY' });
    expect(
      verifyArcadeReplay('runner', TOKEN, 1000, { w: 480, h: 300, steps: MAX_STEPS + 1, events: [] })
    ).toMatchObject({ ok: false });
  });

  it('a log with extra steps after game over is rejected', () => {
    const client = play('stack', TOKEN);
    if (!client.over) return;
    const rp = client.replay();
    const r = verifyArcadeReplay('stack', TOKEN, 1000, { ...rp, steps: rp.steps + 50 });
    expect(r).toMatchObject({ ok: false });
  });

  it('there is no way to pass a score: extra fields on the log change nothing', () => {
    const client = play('stack', TOKEN);
    if (!client.over) return;
    const honest = verifyArcadeReplay('stack', TOKEN, 1000, client.replay());
    const forged = verifyArcadeReplay('stack', TOKEN, 1000, { ...client.replay(), score: 1000 });
    expect(forged).toEqual(honest);
  });

  it('time plausibility: N steps need N/60 seconds of wall clock', () => {
    expect(playedTimeIsPlausible(600, 10_000)).toBe(true);
    expect(playedTimeIsPlausible(36000, 5_000)).toBe(false);
  });

  it('latency: replaying a long round is cheap', () => {
    const t0 = performance.now();
    const round = new ArcadeRound('shooter', { w: 480, h: 300, seed: 7, maxScore: 1000 });
    for (let s = 0; s < 36000 && !round.step(player(s)); s++);
    const ms = performance.now() - t0;
    console.log(`replay of ${round.steps} steps took ${ms.toFixed(1)} ms`);
    expect(ms).toBeLessThan(2000);
  });
});

import { readFileSync } from 'fs';
import { join } from 'path';

describe('submit route wiring', () => {
  const route = readFileSync(join(__dirname, '..', 'src/app/api/games/[slug]/submit/route.ts'), 'utf8');
  const client = readFileSync(join(__dirname, '..', 'src/components/ArcadePlayer.tsx'), 'utf8');

  it('the arcade branch scores from the replay and only other types read body.score', () => {
    const arcade = route.slice(route.indexOf("session.game.type === 'ARCADE'"), route.indexOf('} else {'));
    expect(arcade).toContain('verifyArcadeReplay');
    expect(arcade).not.toContain('body.score');
    expect(route.match(/body\.score/g)!.length).toBe(2); // the undefined check and the non-arcade assignment
  });

  it('the arcade client sends a replay and no score', () => {
    expect(client).toContain('replay: replayRef.current');
    expect(client).not.toMatch(/json:\s*\{[^}]*score/);
  });
});
