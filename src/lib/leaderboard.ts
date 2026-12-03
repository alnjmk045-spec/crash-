/**
 * Leaderboard ranking helpers.
 * Pure functions so they can be unit-tested without a database.
 */

export type Ranked<T> = { rank: number; value: number; item: T };

/**
 * Sorts entries by value (desc) and assigns standard competition ranks:
 * equal values share a rank, and the next distinct value skips ahead
 * (1, 2, 2, 4). Input order breaks ties so callers can pass a stable
 * secondary order (e.g. earlier achiever first).
 */
export function withRanks<T>(entries: { value: number; item: T }[]): Ranked<T>[] {
  const sorted = [...entries].sort((a, b) => b.value - a.value);
  let lastValue: number | null = null;
  let lastRank = 0;
  return sorted.map((entry, i) => {
    const rank = lastValue !== null && entry.value === lastValue ? lastRank : i + 1;
    lastValue = entry.value;
    lastRank = rank;
    return { rank, value: entry.value, item: entry.item };
  });
}

/** Where does `value` land on a board of `values` (1-based, ties share)? */
export function rankOf(value: number, values: number[]): number {
  return values.filter((v) => v > value).length + 1;
}

/** Medal palette for the podium, by 1-based rank. */
export function medal(rank: number): 'gold' | 'silver' | 'bronze' | null {
  if (rank === 1) return 'gold';
  if (rank === 2) return 'silver';
  if (rank === 3) return 'bronze';
  return null;
}
