import { readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';
import {
  armReaction, hasAnswerKey, memoryDeck, pressReaction, reactionScore, verifyMemory, verifyReaction
} from '../src/lib/games/server-state';

const SECRET = 'test-secret-that-is-long-enough-for-hs256-signing-0001';
const TOKEN = 'tok-aaaaaaaaaaaaaaaaaaaaaaaa';
const src = (p: string) => readFileSync(join(__dirname, '..', p), 'utf8');

/** The honest player: knows the deck only because the server revealed it card by card. */
function honestFlips(pairs: number, token = TOKEN): number[] {
  const deck = memoryDeck(SECRET, token, pairs);
  const flips: number[] = [];
  const used = new Set<number>();
  for (let i = 0; i < deck.length; i++) {
    if (used.has(i)) continue;
    const j = deck.findIndex((p, k) => k > i && p === deck[i] && !used.has(k));
    flips.push(i, j);
    used.add(i);
    used.add(j);
  }
  return flips;
}

describe('memory: deck is held by the server', () => {
  it('has each pair id exactly twice and depends on the token and the secret', () => {
    const d = memoryDeck(SECRET, TOKEN, 6);
    for (let p = 0; p < 6; p++) expect(d.filter((x) => x === p)).toHaveLength(2);
    expect(memoryDeck(SECRET, TOKEN, 6)).toEqual(d);
    expect(memoryDeck(SECRET, TOKEN + 'x', 6)).not.toEqual(d);
    expect(memoryDeck(SECRET + 'x', TOKEN, 6)).not.toEqual(d);
  });

  it('an honest finished round verifies and pays pairs x 10', () => {
    expect(verifyMemory(SECRET, TOKEN, 6, honestFlips(6))).toEqual({ ok: true, score: 60, moves: 6 });
  });

  it('a log with misses in it still verifies', () => {
    const deck = memoryDeck(SECRET, TOKEN, 4);
    const a = 0;
    const wrong = deck.findIndex((p, k) => k > 0 && p !== deck[0]);
    const flips = [a, wrong, ...honestFlips(4)];
    const v = verifyMemory(SECRET, TOKEN, 4, flips);
    expect(v.ok).toBe(true);
    if (v.ok) expect(v.moves).toBe(5);
  });

  it('refuses forged, partial, repeated and trailing logs', () => {
    expect(verifyMemory(SECRET, TOKEN, 6, undefined)).toMatchObject({ ok: false });
    expect(verifyMemory(SECRET, TOKEN, 6, [])).toMatchObject({ ok: false });
    expect(verifyMemory(SECRET, TOKEN, 6, [0, 1])).toMatchObject({ ok: false });
    expect(verifyMemory(SECRET, TOKEN, 6, honestFlips(6).slice(0, 10))).toMatchObject({ ok: false, code: 'ROUND_NOT_FINISHED' });
    expect(verifyMemory(SECRET, TOKEN, 6, [...honestFlips(6), 0, 1])).toMatchObject({ ok: false });
    expect(verifyMemory(SECRET, TOKEN, 6, [3, 3])).toMatchObject({ ok: false });
    expect(verifyMemory(SECRET, TOKEN, 6, [0, 99])).toMatchObject({ ok: false });
    expect(verifyMemory(SECRET, TOKEN, 6, [0.5, 1])).toMatchObject({ ok: false });
    // a perfect log made for another session does not carry over
    expect(verifyMemory(SECRET, 'tok-bbbbbbbbbbbbbbbbbbbbbbbb', 6, honestFlips(6))).toMatchObject({ ok: false });
  });
});

describe('reaction: the server times the press', () => {
  const T0 = 1_000_000;
  const arm = (round: number, now = T0) => armReaction(SECRET, TOKEN, round, now, () => 0.5);

  it('picks a delay in range and stamps the go moment', () => {
    const t = arm(0);
    expect(t.delayMs).toBeGreaterThanOrEqual(900);
    expect(t.delayMs).toBeLessThanOrEqual(3100);
    expect(t.goAt).toBe(T0 + t.delayMs);
  });

  it('times a press with the server clock', () => {
    const t = arm(0);
    const r = pressReaction(SECRET, TOKEN, t, t.goAt + 250);
    expect(r).toMatchObject({ ok: true, ms: 250 });
  });

  it('refuses early, forged and expired tickets', () => {
    const t = arm(0);
    expect(pressReaction(SECRET, TOKEN, t, t.goAt - 1)).toEqual({ ok: false, code: 'TOO_EARLY' });
    expect(pressReaction(SECRET, TOKEN, { ...t, goAt: t.goAt - 500 }, t.goAt + 100)).toEqual({ ok: false, code: 'BAD_TICKET' });
    expect(pressReaction(SECRET, TOKEN, { ...t, sig: 'f'.repeat(64) }, t.goAt + 100)).toEqual({ ok: false, code: 'BAD_TICKET' });
    expect(pressReaction(SECRET, 'other-token-xxxxxxxxxxxx', t, t.goAt + 100)).toEqual({ ok: false, code: 'BAD_TICKET' });
    expect(pressReaction(SECRET, TOKEN, t, t.goAt + 60_000)).toEqual({ ok: false, code: 'EXPIRED' });
  });

  function signedRound(rounds: number, ms: number) {
    const out = [];
    for (let r = 0; r < rounds; r++) {
      const t = arm(r, T0 + r * 5000);
      const p = pressReaction(SECRET, TOKEN, t, t.goAt + ms);
      if (!p.ok) throw new Error('setup');
      out.push({ round: p.round, goAt: p.goAt, ms: p.ms, sig: p.sig });
    }
    return out;
  }
  const win = { startedAtMs: T0 - 1000, nowMs: T0 + 60_000 };

  it('scores from the signed times with the original formula', () => {
    const v = verifyReaction(SECRET, TOKEN, 5, signedRound(5, 200), win);
    expect(v).toEqual({ ok: true, score: 100, avgMs: 200 });
    expect(reactionScore(200)).toBe(100);
    expect(reactionScore(1200)).toBe(17);
    expect(reactionScore(5000)).toBe(0);
    expect(reactionScore(50)).toBe(100);
  });

  it('a time the browser edited fails its signature', () => {
    const rs = signedRound(5, 400);
    rs[2] = { ...rs[2]!, ms: 1 };
    expect(verifyReaction(SECRET, TOKEN, 5, rs, win)).toMatchObject({ ok: false });
  });

  it('refuses missing, duplicate, out-of-window and unsigned results', () => {
    const rs = signedRound(5, 300);
    expect(verifyReaction(SECRET, TOKEN, 5, rs.slice(0, 4), win)).toMatchObject({ ok: false });
    expect(verifyReaction(SECRET, TOKEN, 5, [...rs.slice(0, 4), rs[0]], win)).toMatchObject({ ok: false });
    expect(verifyReaction(SECRET, TOKEN, 5, rs, { startedAtMs: T0 + 100_000, nowMs: T0 + 200_000 })).toMatchObject({ ok: false });
    expect(verifyReaction(SECRET, TOKEN, 5, rs.map((r) => ({ ...r, sig: 'a'.repeat(64) })), win)).toMatchObject({ ok: false });
    expect(verifyReaction(SECRET, TOKEN, 5, 'x', win)).toMatchObject({ ok: false });
    expect(verifyReaction(SECRET, TOKEN, 5, [null, null, null, null, null], win)).toMatchObject({ ok: false });
  });
});

describe('quiz: no fallback to a browser score', () => {
  it('detects an answer key', () => {
    expect(hasAnswerKey({ questions: [{}] })).toBe(true);
    expect(hasAnswerKey({ questions: [] })).toBe(false);
    expect(hasAnswerKey(null)).toBe(false);
  });

  it('the submit route never reads a browser score and refuses answers that do not fit the key', () => {
    const route = src('src/app/api/games/[slug]/submit/route.ts');
    expect(route).not.toContain('body.score');
    expect(route).toContain("'BAD_ANSWERS'");
    expect(route).toContain("'UNSUPPORTED_TYPE'");
  });

  it('the clients send flips, signed presses and answers, and no score', () => {
    const c = src('src/components/GamePlayer.tsx');
    expect(c).toContain('submit({ flips })');
    expect(c).toContain('submit({ reactions })');
    expect(c).not.toMatch(/json:\s*\{[^}]*\bscore\b/);
    expect(c).not.toContain('Math.random');
    expect(c).toContain('/deck');
  });
});
