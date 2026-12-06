import { afterEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'fs';
import { api } from '../src/lib/client';

/**
 * Every API route answers with `{ ok: true, data }`, and api() in
 * lib/client.ts unwraps that envelope before it returns. The club play client
 * used to read the response one level too deep, asking for res.data.round
 * while res was already the payload, so every signed-in round threw
 * "Cannot read properties of undefined (reading 'demo')" before it could show
 * a result.
 *
 * These tests pin the contract the client reads against, and fail if the
 * client goes back to the nested shape.
 */

describe('the api client envelope', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('returns the data payload, not the envelope', async () => {
    vi.stubGlobal(
      'fetch',
      async () =>
        new Response(JSON.stringify({ ok: true, data: { demo: false, round: { id: 'round-1', payout: 0 } } }), {
          status: 200,
          headers: { 'content-type': 'application/json' }
        })
    );
    const res = await api<{ demo: boolean; round: { id: string; payout: number } }>('/api/club/play');
    expect(res.round.id).toBe('round-1');
    expect(res.demo).toBe(false);
    // The nested shape is the bug: nothing under .data.
    expect((res as unknown as { data?: unknown }).data).toBeUndefined();
  });

  it('returns a bare payload untouched when the route does not wrap it', async () => {
    vi.stubGlobal(
      'fetch',
      async () =>
        new Response(JSON.stringify({ standings: [{ rank: 1 }] }), {
          status: 200,
          headers: { 'content-type': 'application/json' }
        })
    );
    const res = await api<{ standings: { rank: number }[] }>('/api/club/tournaments');
    expect(res.standings[0].rank).toBe(1);
  });
});

describe('the club clients read the unwrapped payload', () => {
  const files = ['src/components/club/PlayClient.tsx', 'src/components/club/TournamentsClient.tsx'];

  it('never reach through a second .data', () => {
    for (const file of files) {
      const src = readFileSync(file, 'utf8');
      expect(src, `${file} must not read res.data`).not.toMatch(/\bres\.data\b/);
      expect(src, `${file} must not read data.data`).not.toMatch(/\bdata\.data\b/);
      expect(src, `${file} must not type the response as wrapped`).not.toMatch(/api<\{ data: \{/);
    }
  });

  it('hand the plinko board the multiplier the round actually paid', () => {
    const src = readFileSync('src/components/club/PlayClient.tsx', 'utf8');
    expect(src).toMatch(/multiplier: result\.multiplier/);
  });
});

describe('the one-shot payload', () => {
  it('reads the demo result for a demo round and the settled round when signed in', async () => {
    const { pickOneShotRound } = await import('../src/lib/club/round-payload');
    const round = { id: 'round-1', payout: 500 };
    const demo = { id: 'demo', payout: 0 };
    // signed in: the route answers { demo: false, round }
    expect(pickOneShotRound({ demo: false, round })).toBe(round);
    // visitor: the route answers { demo: true, result }
    expect(pickOneShotRound({ demo: true, result: demo })).toBe(demo);
    // a demo answer carries no round, and a signed-in answer carries no result
    expect(pickOneShotRound({ demo: true, result: demo, round: undefined })).toBe(demo);
    expect(pickOneShotRound(null)).toBeNull();
  });
});
