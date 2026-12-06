import { describe, expect, it } from 'vitest';
import { readFileSync } from 'fs';
import { playMines } from '../src/lib/club/games';

/**
 * Mines is settled in one round: the player names the cells, the server places
 * the mines and reveals them. The board must therefore be twenty five cells the
 * engine can settle, no dead squares, and no control the engine cannot honour.
 */

describe('the mines board', () => {
  const board = readFileSync('src/components/club/ClubMinesBoard.tsx', 'utf8');
  const client = readFileSync('src/components/club/PlayClient.tsx', 'utf8');

  it('draws the same twenty five cells the engine settles', () => {
    expect(board).toMatch(/const CELLS = 25/);
    expect(board).toMatch(/Array\.from\(\{ length: CELLS \}/);
  });

  it('only disables a cell once the round is settled or while it is sending', () => {
    expect(board).toMatch(/disabled=\{Boolean\(result\) \|\| busy\}/);
  });

  it('cannot select more cells than the mine count can settle', () => {
    expect(board).toMatch(/const maxPicks = Math\.max\(1, CELLS - mines\)/);
  });

  it('is the client action, and its selection is the picks the engine receives', () => {
    expect(client).toMatch(/<ClubMinesBoard/);
    expect(client).toMatch(/onPick=\{setPicks\}/);
    expect(client).toMatch(/canPlay=\{game\.enabled && picks >= 1 && picks <= 25 - mines\}/);
  });

  it('tells the client the selection is empty before a cell is tapped', () => {
    // A default picks count that the player never chose would be sent as their
    // choice, and the server would reveal cells they did not pick.
    expect(board).toMatch(/useEffect\(\(\) => \{\s*onPick\(0\);/);
    expect(client).not.toMatch(/عدد الاختيارات/);
  });

  it('pays what the engine pays for the same choice', () => {
    const f = Array.from({ length: 64 }, (_, i) => ((i * 37) % 100) / 100);
    const r = playMines(f, 1000, { mines: 5, picks: 3 });
    const o = r.outcome as { chosen: number[]; minePositions: number[]; hitMine: boolean };
    expect(o.chosen).toHaveLength(3);
    expect(o.minePositions).toHaveLength(5);
    expect(o.hitMine).toBe(o.chosen.some((c) => o.minePositions.includes(c)));
    expect(r.payout).toBe(o.hitMine ? 0 : Math.floor(1000 * r.multiplier));
  });
});
