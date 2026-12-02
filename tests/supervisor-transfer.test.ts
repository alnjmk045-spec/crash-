import { describe, expect, it } from 'vitest';
import { DEPARTMENTS, TRANSFER_DEPARTMENTS, isRootActor, isTransferDepartment } from '../src/lib/rbac';
import { REQUEST_CAPS, validateRequestAmount } from '../src/lib/balance-requests';

describe('supervisor role', () => {
  const sup = DEPARTMENTS.management_supervisor;
  it('is read-only: no users.write, no payout or settings write, no reply', () => {
    for (const p of ['users.write', 'payouts.review', 'earnings.review', 'settings.write', 'staff.manage', 'support.reply']) {
      expect(sup.permissions).not.toContain(p);
    }
    expect(sup.permissions).toContain('supervisor.read');
    expect(sup.permissions).toContain('balance.request');
  });
});

describe('balance request caps', () => {
  it('rejects zero, non-integer and over-cap amounts', () => {
    expect(() => validateRequestAmount('POINTS', 0)).toThrow();
    expect(() => validateRequestAmount('POINTS', 1.5)).toThrow();
    expect(() => validateRequestAmount('POINTS', REQUEST_CAPS.POINTS.max + 1)).toThrow();
    expect(() => validateRequestAmount('CASH', REQUEST_CAPS.CASH.max + 1)).toThrow();
    expect(() => validateRequestAmount('CASH', 50)).toThrow();
    expect(() => validateRequestAmount('POINTS', 500)).not.toThrow();
    expect(() => validateRequestAmount('CASH', 2500)).not.toThrow();
  });
});

describe('root and transfer helpers', () => {
  it('only root/ROOT_ADMIN counts as top administration', () => {
    expect(isRootActor({ role: 'ROOT_ADMIN', isRoot: false })).toBe(true);
    expect(isRootActor({ role: 'STAFF', isRoot: true })).toBe(true);
    expect(isRootActor({ role: 'STAFF', isRoot: false })).toBe(false);
  });
  it('transfer departments are real departments and exclude casino or anything unknown', () => {
    for (const d of TRANSFER_DEPARTMENTS) expect(DEPARTMENTS[d]).toBeTruthy();
    expect(isTransferDepartment('finance_review')).toBe(true);
    expect(isTransferDepartment('casino')).toBe(false);
  });
});
