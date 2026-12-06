import { describe, expect, it } from 'vitest';
import { ROULETTE_CELLS, ROULETTE_BET_TYPES, parseRouletteBet } from '../src/lib/club/bets';
import { playRoulette } from '../src/lib/club/games';

describe('club roulette bet table', () => {
  it('has one cell for the zero, 36 numbers, three dozens, three columns and six even-money cells', () => {
    expect(ROULETTE_CELLS.filter((c) => c.betType === 'green')).toHaveLength(1);
    expect(ROULETTE_CELLS.filter((c) => c.betType === 'number')).toHaveLength(36);
    expect(ROULETTE_CELLS.filter((c) => c.betType.startsWith('dozen'))).toHaveLength(3);
    expect(ROULETTE_CELLS.filter((c) => c.betType.startsWith('column'))).toHaveLength(3);
    expect(ROULETTE_CELLS.filter((c) => ['red', 'black', 'even', 'odd', 'low', 'high'].includes(c.betType))).toHaveLength(6);
    expect(ROULETTE_CELLS).toHaveLength(49);
  });

  it('accepts every cell the cloth can draw', () => {
    for (const cell of ROULETTE_CELLS) {
      const params = cell.betType === 'number' ? { betType: cell.betType, number: cell.number } : { betType: cell.betType };
      const bet = parseRouletteBet(params);
      expect(bet, `cell ${cell.id} was refused`).not.toBeNull();
      expect(bet!.betType).toBe(cell.betType);
    }
  });

  it('refuses a bet type the engine does not settle, so a typo cannot take a stake', () => {
    expect(parseRouletteBet({ betType: 'redd' })).toBeNull();
    expect(parseRouletteBet({ betType: 'split' })).toBeNull();
    expect(parseRouletteBet({ betType: 'column4' })).toBeNull();
    expect(parseRouletteBet({ betType: 'dozen0' })).toBeNull();
    expect(parseRouletteBet({ betType: 42 })).toBeNull();
  });

  it('refuses a straight number outside 0 to 36 and accepts the edges', () => {
    expect(parseRouletteBet({ betType: 'number', number: -1 })).toBeNull();
    expect(parseRouletteBet({ betType: 'number', number: 37 })).toBeNull();
    expect(parseRouletteBet({ betType: 'number', number: 1.5 })).toBeNull();
    expect(parseRouletteBet({ betType: 'number', number: '7' })).toBeNull();
    expect(parseRouletteBet({ betType: 'number' })).toBeNull();
    expect(parseRouletteBet({ betType: 'number', number: 0 })).toEqual({ betType: 'number', number: 0 });
    expect(parseRouletteBet({ betType: 'number', number: 36 })).toEqual({ betType: 'number', number: 36 });
  });

  it('every accepted bet type is one the engine actually pays on', () => {
    // A red-pocket spin: red, odd and low must pay, and the straight 1 pays.
    const redWin = playRoulette([0.03], 100, { betType: 'red' });
    expect(redWin.payout).toBeGreaterThan(0);
    const straight = playRoulette([0.03], 100, { betType: 'number', number: 1 });
    expect(straight.payout).toBeGreaterThan(0);
    for (const type of ROULETTE_BET_TYPES) {
      const params = type === 'number' ? { betType: type, number: 1 } : { betType: type };
      const out = playRoulette([0.03], 100, params);
      expect(typeof out.payout).toBe('number');
    }
  });
});
