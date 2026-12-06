/**
 * The club mines board, as pure arithmetic.
 *
 * Both sides read this file: the server places the mines and prices a tap, and
 * the browser's demo board does exactly the same without a round row. The
 * ladder is the published one — the fair odds on the cells still in play, less
 * the house edge — so a demo board and a real board pay the same multiplier for
 * the same tap.
 */

export const MINES_CELLS = 25;
export const MINES_MAX = 24;
/** A board nobody has touched for this long is closed at what it was worth. */
export const MINES_IDLE_MS = 30 * 60 * 1000;

function combinations(n: number, k: number): number {
  if (k < 0 || k > n) return 0;
  let r = 1;
  for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i;
  return Math.round(r);
}

/**
 * The multiplier after `revealed` safe cells on a board of `mines`, truncated
 * to two decimals. Truncated, never rounded up: the display never promises more
 * than the payout.
 */
export function minesMultiplier(mines: number, revealed: number): number {
  if (revealed <= 0) return 1;
  const safe = MINES_CELLS - mines;
  if (revealed > safe) return 0;
  const fair = combinations(MINES_CELLS, revealed) / combinations(safe, revealed);
  return Math.floor(fair * 0.97 * 100) / 100;
}

/**
 * Where the mines sit, from the round's floats. The server uses the round's
 * seed; the demo board uses Math.random. Same shuffle either way, so the board
 * a visitor sees in demo is placed the way the real one is.
 */
export function placeMines(floats: number[], mines: number): number[] {
  const count = Math.min(MINES_MAX, Math.max(1, Math.floor(mines)));
  const order = Array.from({ length: MINES_CELLS }, (_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor((floats[i % floats.length] ?? 0) * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order.slice(0, count).sort((a, b) => a - b);
}
