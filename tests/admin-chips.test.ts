import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';

const strip = (p: string) => readFileSync(p, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

describe('admin demo chips', () => {
  const route = strip('src/app/api/admin/chips/route.ts');
  it('never touches points, earnings, wallets, redeem or payout', () => {
    expect(/pointsBalance|pointsLedger|earningsLedger|wallet|redeem|payout|lib\/points|lib\/earnings/i.test(route)).toBe(false);
  });
  it('is staff-gated, capped, idempotent and audited', () => {
    // Chips are the casino currency: the people who run the games hold the gate,
    // not every desk that can open settings.
    expect(route).toMatch(/requirePermission\(actor, 'games\.manage'\)/);
    expect(route).not.toMatch(/settings\.write/);
    expect(route).toMatch(/ALL_USERS_ADD/);
    expect(route).toMatch(/idempotencyKey/);
    expect(route).toMatch(/CHIPS_GRANT/);
  });
  it('chip writes stay inside lib/chips.ts', () => {
    expect(/casinoBalance/.test(route)).toBe(false);
  });
});
