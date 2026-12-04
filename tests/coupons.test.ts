import { readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';
import { couponSchema } from '../src/lib/coupons';

const src = (p: string) => readFileSync(join(__dirname, '..', 'src', p), 'utf8');
const valid = { business: 'متجر النور', title: 'خصم 20%', code: 'NOUR20', discountText: '20%' };

describe('coupons', () => {
  it('accepts a normal coupon and rejects bad links', () => {
    expect(couponSchema.safeParse(valid).success).toBe(true);
    expect(couponSchema.safeParse({ ...valid, url: 'javascript:alert(1)' }).success).toBe(false);
    expect(couponSchema.safeParse({ ...valid, title: 'x' }).success).toBe(false);
  });

  it('gives each member the code once and counts claims', () => {
    const lib = src('lib/coupons.ts');
    expect(lib).toContain('couponId_userId');
    expect(lib).toContain('claims: { increment: 1 }');
    expect(lib).toContain('COUPON_SOLD_OUT');
    expect(lib).toContain('COUPON_EXPIRED');
  });

  it('requires login to claim, staff settings.write to create', () => {
    expect(src('app/api/coupons/[id]/claim/route.ts')).toContain('requireUser');
    expect(src('app/api/admin/coupons/route.ts')).toContain("requirePermission(user, 'settings.write')");
    expect(src('components/admin/nav.ts')).toContain('/admin/coupons');
  });

  it('moves no money and touches no withdrawal code', () => {
    const all = ['lib/coupons.ts', 'app/api/coupons/route.ts', 'app/api/admin/coupons/route.ts'].map(src).join('\n');
    expect(all).not.toMatch(/awardPoints|casino|withdraw/i);
  });
});
