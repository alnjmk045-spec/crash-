import { readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';
import { NON_MEMBER_PAYOUTS, MEMBER_PAYOUT_WHERE, nonMemberPayoutReason } from '@/lib/payouts';

const root = join(__dirname, '..');
const read = (rel: string) => readFileSync(join(root, rel), 'utf8');

/**
 * One payout row in production is not a member request. Owner decision,
 * 2026-12-08: keep the record, change nothing about it, take it out of every
 * total, and flag it on the admin lists.
 */
describe('a payout that is not a member request', () => {
  it('is recorded with a reason', () => {
    expect(NON_MEMBER_PAYOUTS.length).toBeGreaterThan(0);
    for (const row of NON_MEMBER_PAYOUTS) {
      expect(row.id).toMatch(/^[a-z0-9]{20,}$/);
      expect(row.reason.length).toBeGreaterThan(5);
      expect(nonMemberPayoutReason(row.id)).toBe(row.reason);
    }
    expect(nonMemberPayoutReason('cmanymemberpayoutid00000')).toBeNull();
  });

  it('is filtered out of the aggregate queries', () => {
    expect(MEMBER_PAYOUT_WHERE.id.notIn).toEqual(NON_MEMBER_PAYOUTS.map((r) => r.id));

    const adminApi = read('src/app/api/admin/[...path]/route.ts');
    expect(adminApi).toContain('where: MEMBER_PAYOUT_WHERE');

    const revenue = read('src/app/api/admin/revenue/route.ts');
    expect(revenue).toContain('...MEMBER_PAYOUT_WHERE');

    const collect = read('src/lib/command/collect.ts');
    const uses = collect.split('MEMBER_PAYOUT_WHERE').length - 1;
    // One import plus three payout queries.
    expect(uses).toBe(4);
  });

  it('is never deleted and never rewritten', () => {
    const files = [
      'src/app/api/admin/[...path]/route.ts',
      'src/lib/command/collect.ts',
      'src/app/api/admin/revenue/route.ts'
    ];
    for (const file of files) {
      const source = read(file);
      expect(source).not.toContain('payout.delete');
      expect(source).not.toContain('payout.deleteMany');
    }
  });

  it('is flagged on both admin lists', () => {
    for (const page of ['src/app/admin/payouts/page.tsx', 'src/app/admin/withdrawals/page.tsx']) {
      const source = read(page);
      expect(source).toContain('nonMemberPayoutReason(');
    }
  });
});
