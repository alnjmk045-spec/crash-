import { describe, expect, it } from 'vitest';
import { readFileSync } from 'fs';
import { playMines } from '../src/lib/club/games';
import { minesMultiplier, MINES_CELLS, placeMines } from '../src/lib/club/mines';

/**
 * Mines is a round with a life of its own: the stake is held while the board is
 * open, each tap opens one cell, and the player takes the value when they want
 * it. The board must therefore be twenty five cells the server can settle, one
 * action per tap, and a cash-out that pays what the open cells are worth.
 */

describe('the mines board', () => {
  const board = readFileSync('src/components/club/ClubMinesBoard.tsx', 'utf8');
  const client = readFileSync('src/components/club/PlayClient.tsx', 'utf8');

  it('draws the same twenty five cells the engine settles', () => {
    expect(board).toContain('MINES_CELLS');
    expect(board).toMatch(/Array\.from\(\{ length: MINES_CELLS \}/);
    expect(MINES_CELLS).toBe(25);
  });

  it('is only tappable while the round is open', () => {
    expect(board).toContain("const open = round?.status === 'PENDING'");
    expect(board).toMatch(/disabled=\{!open \|\| busy\}/);
  });

  it('sends one cell per tap, and nothing else', () => {
    expect(board).toMatch(/onClick=\{\(\) => onReveal\(cell\)\}/);
    expect(client).toContain("'/api/club/play/mines/reveal'");
    expect(client).toMatch(/json: \{ roundId: round\.id, cell \}/);
  });

  it('offers the cash-out only while the round is open, with the amount on it', () => {
    expect(board).toContain('{open ? (');
    expect(board).toContain('className="club-mines-cash"');
    expect(board).toContain('money(cashValue, currency');
    expect(client).toContain("'/api/club/play/mines/cashout'");
  });

  it('never shows where the mines are before the round is over', () => {
    expect(board).toContain('const minesSet = new Set(over && round?.minePositions ? round.minePositions : [])');
    // And the server sends them only once it has settled.
    const play = readFileSync('src/lib/club/play.ts', 'utf8');
    expect(play).toContain('minePositions: over && Array.isArray(stored.minePositions) ? stored.minePositions : null');
  });

  it('is the client action: one start, then taps, then the cash-out', () => {
    expect(client).toMatch(/<ClubMinesBoard/);
    expect(client).toMatch(/onStart=\{startMines\}/);
    expect(client).toMatch(/onReveal=\{revealMines\}/);
    expect(client).toMatch(/onCashOut=\{cashOutMines\}/);
    expect(client).toContain("'/api/club/play/mines'");
  });

  it('demos in the browser for a visitor, with no request', () => {
    const start = client.slice(client.indexOf('async function startMines'), client.indexOf('async function revealMines'));
    expect(start).toContain('if (!signedIn || demo)');
    expect(start).toContain('placeMines(');
    expect(start.indexOf('if (!signedIn || demo)')).toBeLessThan(start.indexOf("'/api/club/play/mines'"));
  });

  it('pays the ladder the published engine pays', () => {
    const f = Array.from({ length: 64 }, (_, i) => ((i * 37) % 100) / 100);
    const r = playMines(f, 1000, { mines: 5, picks: 3 });
    const o = r.outcome as { chosen: number[]; minePositions: number[]; hitMine: boolean };
    expect(o.chosen).toHaveLength(3);
    expect(o.minePositions).toHaveLength(5);
    expect(o.hitMine).toBe(o.chosen.some((c) => o.minePositions.includes(c)));
    expect(r.payout).toBe(o.hitMine ? 0 : Math.floor(1000 * r.multiplier));
    // Same ladder: three cells on a five-mine board pay what the one-shot
    // engine paid for the same three cells.
    if (!o.hitMine) expect(r.multiplier).toBe(minesMultiplier(5, 3));
  });

  it('places the board the same way on both sides', () => {
    const floats = Array.from({ length: 64 }, (_, i) => ((i * 41) % 100) / 100);
    const placed = placeMines(floats, 5);
    expect(placed).toHaveLength(5);
    expect(new Set(placed).size).toBe(5);
    expect(placed.every((c) => c >= 0 && c < 25)).toBe(true);
    // Deterministic: the same floats place the same board.
    expect(placeMines(floats, 5)).toEqual(placed);
  });
});
