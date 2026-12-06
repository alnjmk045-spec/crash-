import { describe, expect, it } from 'vitest';
import { readFileSync } from 'fs';
import { minesMultiplier, MINES_CELLS } from '../src/lib/club/play';

/**
 * Mines became a round with a life of its own: a stake is held while the board
 * is open, each tap reveals one cell, a mine ends it at zero and the player can
 * take the value at any moment. The parts that can cost a player money are the
 * multiplier ladder, the board staying shut until the round is over, and the
 * stake never being stranded when a board is abandoned.
 */
const read = (p: string) => readFileSync(p, 'utf8');

describe('the mines multiplier ladder', () => {
  it('is 1.00 before any cell is open', () => {
    expect(minesMultiplier(3, 0)).toBe(1);
  });

  it('pays the fair odds on the cells still in play, less the edge', () => {
    // 25 cells, 3 mines: one safe cell is 25/22 of the stake, less 3%.
    expect(minesMultiplier(3, 1)).toBeCloseTo(Math.floor((25 / 22) * 0.97 * 100) / 100, 5);
    expect(minesMultiplier(3, 1)).toBe(1.1);
  });

  it('only ever rises as the board opens', () => {
    for (const mines of [1, 3, 5, 24]) {
      const safe = MINES_CELLS - mines;
      let last = 0;
      for (let k = 1; k <= safe; k++) {
        const m = minesMultiplier(mines, k);
        expect(m, `mines=${mines} revealed=${k}`).toBeGreaterThan(last);
        last = m;
      }
    }
  });

  it('is worth nothing past the last safe cell', () => {
    expect(minesMultiplier(3, MINES_CELLS - 3 + 1)).toBe(0);
  });
});

describe('an open board keeps its mines on the server', () => {
  const src = read('src/lib/club/play.ts');
  const block = src.slice(src.indexOf('export function minesPublicRound'), src.indexOf('export type MinesPublicRound'));

  it('hides the mine positions while the round is pending', () => {
    expect(block).toContain("const over = round.status !== 'PENDING'");
    expect(block).toContain('minePositions: over && Array.isArray(stored.minePositions) ? stored.minePositions : null');
  });

  it('reports the multiplier the open cells are worth', () => {
    expect(block).toContain('const multiplier = over ? round.multiplier : minesMultiplier(mines, revealed.length)');
  });
});

describe('the stake is never stranded', () => {
  const src = read('src/lib/club/play.ts');

  it('closes the previous board when a new one starts', () => {
    const start = src.slice(src.indexOf('export async function startClubMines'), src.indexOf('export async function revealClubMinesCell'));
    expect(start).toContain('await closeMinesRounds(account.id)');
  });

  it('pays an abandoned board what its open cells were worth, not the stake', () => {
    const close = src.slice(src.indexOf('export async function closeMinesRounds'), src.indexOf('export async function startClubMines'));
    expect(close).toContain('const multiplier = minesMultiplier(mines, revealed.length)');
    expect(close).toContain('const payout = capPayout(Math.floor(round.stake * multiplier), maxPayout)');
    expect(close).toContain('if (payout > 0)');
    expect(close).toContain("where: { id: round.id, status: 'PENDING' }");
  });

  it('sweeps idle boards whenever the account touches the club', () => {
    expect(read('src/lib/club/mines.ts')).toContain('export const MINES_IDLE_MS');
    const get = src.slice(src.indexOf('export async function getClubMinesRound'));
    expect(get).toContain('await closeMinesRounds(accountId, { idledOnly: true })');
  });
});

describe('one tap, one cell, one payout', () => {
  const src = read('src/lib/club/play.ts');

  it('locks the round row before it reads the board', () => {
    const reveal = src.slice(src.indexOf('export async function revealClubMinesCell'), src.indexOf('export async function cashOutClubMines'));
    expect(reveal).toContain('FOR UPDATE');
    expect(reveal).toContain("if (locked.status !== 'PENDING')");
    expect(reveal).toContain('if (revealed.includes(cell))');
  });

  it('ends the round on a mine and pays nothing', () => {
    const reveal = src.slice(src.indexOf('export async function revealClubMinesCell'), src.indexOf('export async function cashOutClubMines'));
    expect(reveal).toContain('if (stored.minePositions.includes(cell))');
    expect(reveal).toContain('payout: 0');
    expect(reveal).toContain("result: { hitMine: true, cell, multiplier: 0, payout: 0 }");
  });

  it('cashes out at the ladder, never above the table cap', () => {
    const cash = src.slice(src.indexOf('export async function cashOutClubMines'));
    expect(cash).toContain('const multiplier = minesMultiplier(stored.mines, revealed.length)');
    expect(cash).toContain('capPayout(Math.floor(locked.stake * multiplier), maxPayout)');
  });

  it('credits a settled board exactly once', () => {
    expect(src).toContain('idempotencyKey: `win:${locked.id}`');
  });
});

describe('the endpoints exist and are rate limited', () => {
  const routes = [
    ['start', 'src/app/api/club/play/mines/route.ts', 'startClubMines'],
    ['reveal', 'src/app/api/club/play/mines/reveal/route.ts', 'revealClubMinesCell'],
    ['cash out', 'src/app/api/club/play/mines/cashout/route.ts', 'cashOutClubMines']
  ] as const;

  for (const [label, path, fn] of routes) {
    it(`${label} posts to its own route`, () => {
      const src = read(path);
      expect(src).toContain(fn);
      expect(src).toContain('requireClubAccount()');
      expect(src).toContain('checkRateLimit(');
    });
  }
});
