/**
 * FORTRESS V4.0 — server-held state for memory and reaction games.
 *
 * Neither game can be replayed from inputs alone, because the thing that
 * matters (which card is where, when the colour turned gold) was decided in
 * the browser. So the server decides it, without storing anything: every
 * secret value is derived from HMAC(AUTH_SECRET, session token). The browser
 * cannot compute the deck or sign a reaction time.
 *
 *  - Memory: the server derives the deck and sends it once at round start (so
 *    flips are instant). The browser submits the order it flipped cards in and
 *    the server replays the flips against its own deck. A forged "I finished"
 *    fails because the log does not match the deck. A determined person can
 *    read the deck from the response; that is the bot problem, not forgery.
 *  - Reaction: the server picks the delay and stamps the moment the colour
 *    turns gold. A press is timed by the server clock and returned with a
 *    signature. Submit carries those signed results, never a time the browser
 *    measured itself.
 */
import { createHmac, timingSafeEqual } from 'crypto';
import { makeRng } from '@/lib/games/replay';

export const MEMORY_MIN_PAIRS = 4;
export const MEMORY_MAX_PAIRS = 8;
export const MAX_FLIPS = 400;
/** A human cannot pick two cards, see them and pick again faster than this. */
export const MIN_MS_PER_MOVE = 300;

export const REACTION_MIN_DELAY_MS = 900;
export const REACTION_MAX_DELAY_MS = 3100;
export const REACTION_MAX_MS = 10_000;

function mac(secret: string, parts: (string | number)[]): string {
  return createHmac('sha256', secret).update(parts.join('|')).digest('hex');
}

function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

function seedOf(secret: string, label: string, token: string): number {
  const hex = mac(secret, [label, token]).slice(0, 12);
  return (parseInt(hex, 16) % 2147483646) + 1;
}

// ------------------------------------------------------------------ memory

export function memoryPairs(config: { pairs?: number } | null | undefined): number {
  return Math.min(MEMORY_MAX_PAIRS, Math.max(MEMORY_MIN_PAIRS, config?.pairs || 6));
}

/** deck[i] is the pair id (0..pairs-1) under card i. Fisher-Yates from a keyed seed. */
export function memoryDeck(secret: string, token: string, pairs: number): number[] {
  const deck = Array.from({ length: pairs * 2 }, (_, i) => Math.floor(i / 2));
  const rng = makeRng(seedOf(secret, 'memory', token));
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j]!, deck[i]!];
  }
  return deck;
}

export type MemoryVerdict =
  | { ok: true; score: number; moves: number }
  | { ok: false; code: string; message: string };

/**
 * `flips` is the order the player picked cards: two picks per move. The round
 * counts only if it matches every pair against the server's deck and ends the
 * moment the last pair is matched.
 */
export function verifyMemory(secret: string, token: string, pairs: number, flips: unknown): MemoryVerdict {
  const bad = (m = 'سجل الجولة غير صالح'): MemoryVerdict => ({ ok: false, code: 'BAD_FLIPS', message: m });
  if (!Array.isArray(flips) || flips.length === 0 || flips.length > MAX_FLIPS || flips.length % 2 !== 0) return bad();
  const deck = memoryDeck(secret, token, pairs);
  const matched = new Set<number>();
  let moves = 0;
  for (let k = 0; k < flips.length; k += 2) {
    if (matched.size === deck.length) return bad(); // flips after the round was already won
    const a = flips[k];
    const b = flips[k + 1];
    if (!Number.isInteger(a) || !Number.isInteger(b)) return bad();
    if (a < 0 || b < 0 || a >= deck.length || b >= deck.length || a === b) return bad();
    if (matched.has(a) || matched.has(b)) return bad();
    moves += 1;
    if (deck[a] === deck[b]) {
      matched.add(a);
      matched.add(b);
    }
  }
  if (matched.size !== deck.length) return { ok: false, code: 'ROUND_NOT_FINISHED', message: 'الجولة لم تكتمل' };
  return { ok: true, score: pairs * 10, moves };
}

// ---------------------------------------------------------------- reaction

export type ArmTicket = { round: number; delayMs: number; goAt: number; sig: string };

export function armReaction(secret: string, token: string, round: number, nowMs: number, rand: () => number = Math.random): ArmTicket {
  const delayMs = Math.round(REACTION_MIN_DELAY_MS + rand() * (REACTION_MAX_DELAY_MS - REACTION_MIN_DELAY_MS));
  const goAt = nowMs + delayMs;
  return { round, delayMs, goAt, sig: mac(secret, ['arm', token, round, goAt]) };
}

export type PressResult =
  | { ok: true; round: number; goAt: number; ms: number; sig: string }
  | { ok: false; code: 'BAD_TICKET' | 'TOO_EARLY' | 'EXPIRED' };

/** Time a press with the server clock. The signature covers the time, so the browser cannot edit it. */
export function pressReaction(
  secret: string,
  token: string,
  t: { round: number; goAt: number; sig: string },
  nowMs: number
): PressResult {
  if (!safeEqual(mac(secret, ['arm', token, t.round, t.goAt]), t.sig)) return { ok: false, code: 'BAD_TICKET' };
  if (nowMs < t.goAt) return { ok: false, code: 'TOO_EARLY' };
  const ms = nowMs - t.goAt;
  if (ms > REACTION_MAX_MS) return { ok: false, code: 'EXPIRED' };
  return { ok: true, round: t.round, goAt: t.goAt, ms, sig: mac(secret, ['press', token, t.round, t.goAt, ms]) };
}

export type SignedPress = { round: number; goAt: number; ms: number; sig: string };

export type ReactionVerdict =
  | { ok: true; score: number; avgMs: number }
  | { ok: false; code: string; message: string };

/** Same scoring formula the game always used: 100 at 200 ms, minus 1 point per 12 ms. */
export function reactionScore(avgMs: number): number {
  return Math.max(0, Math.min(100, Math.round(100 - (avgMs - 200) / 12)));
}

export function reactionRounds(config: { rounds?: number } | null | undefined): number {
  return Math.min(10, Math.max(3, config?.rounds || 5));
}

export function verifyReaction(
  secret: string,
  token: string,
  rounds: number,
  results: unknown,
  window: { startedAtMs: number; nowMs: number }
): ReactionVerdict {
  const bad = (code = 'BAD_REACTIONS'): ReactionVerdict => ({ ok: false, code, message: 'نتائج الجولة غير صالحة' });
  if (!Array.isArray(results) || results.length !== rounds) return bad();
  const seen = new Set<number>();
  let total = 0;
  for (const r of results as SignedPress[]) {
    if (!r || !Number.isInteger(r.round) || !Number.isInteger(r.goAt) || !Number.isInteger(r.ms) || typeof r.sig !== 'string') return bad();
    if (r.round < 0 || r.round >= rounds || seen.has(r.round)) return bad();
    if (r.ms < 0 || r.ms > REACTION_MAX_MS) return bad();
    if (r.goAt < window.startedAtMs || r.goAt > window.nowMs) return bad('BAD_TIMING');
    if (!safeEqual(mac(secret, ['press', token, r.round, r.goAt, r.ms]), r.sig)) return bad();
    seen.add(r.round);
    total += r.ms;
  }
  const avgMs = total / rounds;
  return { ok: true, score: reactionScore(avgMs), avgMs: Math.round(avgMs) };
}

// -------------------------------------------------------------------- quiz

/**
 * A game with an answer key must be scored from submitted answers. If the
 * answers do not fit the key the submit is refused; it never falls back to a
 * score the browser claims.
 */
export function hasAnswerKey(config: { questions?: unknown[] } | null | undefined): boolean {
  return Array.isArray(config?.questions) && config!.questions!.length > 0;
}
