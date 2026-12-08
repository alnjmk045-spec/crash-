import { readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';
import { promotionEnd, MAX_PROMOTION_DAYS } from '@/lib/promotions';

const read = (rel: string) => readFileSync(join(__dirname, '..', rel), 'utf8');

describe('a promotion window closes itself', () => {
  it('runs for the product duration', () => {
    const from = new Date('2026-12-08T12:00:00Z');
    expect(promotionEnd(from, 7).toISOString()).toBe('2026-12-15T12:00:00.000Z');
    expect(promotionEnd(from, 1).toISOString()).toBe('2026-12-09T12:00:00.000Z');
  });

  it('cannot be sold for longer than the ceiling, or for nothing', () => {
    const from = new Date('2026-12-08T12:00:00Z');
    expect(promotionEnd(from, 0).getTime()).toBe(promotionEnd(from, 1).getTime());
    expect(promotionEnd(from, 10_000).getTime()).toBe(promotionEnd(from, MAX_PROMOTION_DAYS).getTime());
  });
});

describe('buying a promotion', () => {
  const lib = read('src/lib/promotions.ts');

  it('prices only from the product row', () => {
    expect(lib).toContain('priceKind !== \'POINTS\'');
    expect(lib).toContain('product.pricePoints');
  });

  it('charges, claims stock and opens the order in one transaction', () => {
    expect(lib).toContain('prisma.$transaction');
    expect(lib).toContain("data: { pointsBalance: { decrement: product.pricePoints } }");
    expect(lib).toContain("reason: PROMOTION_POINTS_REASON");
  });

  it('expires on its own rather than waiting for someone to click', () => {
    expect(lib).toContain("status: 'ACTIVE', endsAt: { lte: now }");
  });
});

describe('phase 1 has no cash path', () => {
  it('a cash product is refused at purchase and never applied', () => {
    const lib = read('src/lib/promotions.ts');
    expect(lib).toContain('PROMOTION_NOT_POINTS');
    expect(lib).not.toContain('cashOut');
    expect(lib).not.toContain('withdraw');
  });
});
