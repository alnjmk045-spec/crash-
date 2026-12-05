import { describe, expect, it } from 'vitest';
import { SERIES_TABLES, tableRef, sum, statusRows } from '../src/lib/command/aggregate';

describe('command center aggregates', () => {
  it('only ever builds SQL for tables on the allowlist', () => {
    for (const table of SERIES_TABLES) {
      expect(String(tableRef(table).sql)).toBe('"' + table + '"');
    }
    expect(() => tableRef('User"; DROP TABLE "User' as never)).toThrow(/not allowed/);
  });

  it('treats a null aggregate as zero', () => {
    expect(sum(null)).toBe(0);
    expect(sum(undefined)).toBe(0);
    expect(sum(0)).toBe(0);
    expect(sum(42)).toBe(42);
  });

  it('renders a status row with money only when the query asked for it', () => {
    const rows = statusRows([
      { key: 'OPEN', count: 3 },
      { key: 'PAID', count: 2, cents: 125050 }
    ]);
    expect(rows[0]).toEqual({ status: 'OPEN', count: 3, amount: null });
    expect(rows[1].status).toBe('PAID');
    expect(rows[1].count).toBe(2);
    expect(typeof rows[1].amount).toBe('string');
  });

  it('has no duplicate tables in the allowlist', () => {
    expect(new Set(SERIES_TABLES).size).toBe(SERIES_TABLES.length);
  });
});
