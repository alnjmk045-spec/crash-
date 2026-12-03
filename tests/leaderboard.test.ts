import { describe, expect, it } from 'vitest';
import { withRanks, rankOf, medal } from '../src/lib/leaderboard';

describe('withRanks', () => {
  it('sorts descending and numbers sequentially without ties', () => {
    const out = withRanks([
      { value: 5, item: 'a' },
      { value: 9, item: 'b' },
      { value: 1, item: 'c' }
    ]);
    expect(out.map((r) => [r.rank, r.value, r.item])).toEqual([
      [1, 9, 'b'],
      [2, 5, 'a'],
      [3, 1, 'c']
    ]);
  });

  it('gives equal values the same rank and skips the next rank', () => {
    const out = withRanks([
      { value: 10, item: 'a' },
      { value: 10, item: 'b' },
      { value: 7, item: 'c' },
      { value: 7, item: 'd' },
      { value: 1, item: 'e' }
    ]);
    expect(out.map((r) => r.rank)).toEqual([1, 1, 3, 3, 5]);
  });

  it('handles empty and single-entry boards', () => {
    expect(withRanks([])).toEqual([]);
    expect(withRanks([{ value: 3, item: 'x' }])).toEqual([{ rank: 1, value: 3, item: 'x' }]);
  });

  it('does not mutate the input array', () => {
    const input = [
      { value: 1, item: 'a' },
      { value: 2, item: 'b' }
    ];
    withRanks(input);
    expect(input.map((e) => e.item)).toEqual(['a', 'b']);
  });
});

describe('rankOf', () => {
  it('counts strictly greater values', () => {
    expect(rankOf(10, [10, 10, 7, 1])).toBe(1);
    expect(rankOf(7, [10, 10, 7, 1])).toBe(3);
    expect(rankOf(0, [10, 10, 7, 1])).toBe(5);
  });
});

describe('medal', () => {
  it('maps the podium and nothing else', () => {
    expect(medal(1)).toBe('gold');
    expect(medal(2)).toBe('silver');
    expect(medal(3)).toBe('bronze');
    expect(medal(4)).toBeNull();
  });
});

describe('opt-out filtering (board pipeline shape)', () => {
  it('dropping hidden users before ranking keeps order and closes gaps', () => {
    const rows = [
      { userId: 'a', value: 100 },
      { userId: 'b', value: 90 },
      { userId: 'c', value: 80 },
      { userId: 'd', value: 70 }
    ];
    const hidden = new Set(['b', 'd']);
    const visible = rows.filter((r) => !hidden.has(r.userId));
    const board = withRanks(visible.map((r) => ({ value: r.value, item: r.userId })));
    expect(board.map((r) => [r.rank, r.item])).toEqual([
      [1, 'a'],
      [2, 'c']
    ]);
  });
});
