import { readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';
import { NON_MEMBER_PAYOUTS, MEMBER_PAYOUT_WHERE, nonMemberPayoutReason } from '@/lib/payouts';

const read = (rel: string) => readFileSync(join(__dirname, '..', rel), 'utf8');

describe('the payout queue holds member requests only', () => {
  const route = read('src/app/api/admin/[...path]/route.ts');
  const queue = route.slice(route.indexOf("case 'payouts': {"), route.indexOf("case 'staff': {"));

  it('keeps the record but never lists it where money is approved', () => {
    // The row stays in the table (owner decision, 2026-12-08); it just never
    // reaches the screen where a real payout is approved.
    expect(NON_MEMBER_PAYOUTS.length).toBeGreaterThan(0);
    for (const row of NON_MEMBER_PAYOUTS) {
      expect(nonMemberPayoutReason(row.id)).toBe(row.reason);
      expect(MEMBER_PAYOUT_WHERE.id.notIn).toContain(row.id);
    }
    expect(queue).toContain('where: MEMBER_PAYOUT_WHERE');
  });

  it('says on the screen that something is held back instead of hiding it', () => {
    expect(queue).toContain('heldBack');
    expect(read('src/app/admin/payouts/page.tsx')).toContain('data.heldBack');
  });

  it('never deletes the record to clean a screen', () => {
    expect(route).not.toMatch(/payout\.delete(Many)?\(/);
  });

  it('still refuses to change a paid or rejected payout', () => {
    expect(route).toContain("current.status === 'PAID' || current.status === 'REJECTED'");
  });
});
