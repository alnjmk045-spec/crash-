import { readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';
import { commissionFor, orderSchema, productSchema } from '../src/lib/store';

const src = (p: string) => readFileSync(join(__dirname, '..', 'src', p), 'utf8');

describe('digital-services store', () => {
  it('records the platform commission per sale', () => {
    expect(commissionFor(20000, 20)).toBe(4000);
    expect(commissionFor(999, 15)).toBe(150);
    expect(commissionFor(5000, 0)).toBe(0);
  });

  it('validates a product and an order request', () => {
    expect(productSchema.safeParse({ name: 'تصميم لوجو', priceEgp: 300, commissionPercent: 25 }).success).toBe(true);
    expect(productSchema.safeParse({ name: 'x', priceEgp: 300 }).success).toBe(false);
    expect(productSchema.safeParse({ name: 'تصميم لوجو', priceEgp: 0 }).success).toBe(false);
    expect(orderSchema.safeParse({ productId: 'abc' }).success).toBe(true);
    expect(orderSchema.safeParse({ productId: '' }).success).toBe(false);
  });

  it('moves no money and no points: manual payment only', () => {
    const lib = src('lib/store.ts');
    expect(lib).toContain('commissionCents');
    expect(lib).not.toContain('awardPoints');
    expect(lib).not.toContain('points/redeem');
    expect(lib).not.toContain('earnings/payout');
    expect(lib).not.toContain('stripe');
    expect(lib).not.toContain('paymob');
  });

  it('needs a signed-in member to request and settings.write to manage', () => {
    expect(src('app/api/store/orders/route.ts')).toContain('requireUser');
    expect(src('app/api/admin/store/route.ts')).toContain("requirePermission(user, 'earnings.review')");
    expect(src('components/admin/nav.ts')).toContain('/admin/store');
    expect(src('app/store/page.tsx')).toContain('/api/store/orders');
  });
});
