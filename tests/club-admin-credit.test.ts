import { describe, expect, it } from 'vitest';
import { readFileSync } from 'fs';

/**
 * Staff credit Club chips. That is a ledger write, so it has to be one
 * transaction, with a reason on the row, an audit row naming who did it, and a
 * cap. It must never reach the player-facing deposit or withdrawal path, and it
 * must never edit the wallet module: it calls it.
 */
describe('the admin club credit', () => {
  const route = readFileSync('src/app/api/admin/club/credit/route.ts', 'utf8');
  const accounts = readFileSync('src/app/api/admin/club/accounts/route.ts', 'utf8');
  const page = readFileSync('src/app/admin/club/page.tsx', 'utf8');
  const nav = readFileSync('src/components/admin/nav.ts', 'utf8');

  it('needs staff with write permission', () => {
    expect(route).toMatch(/requireStaff\(\)/);
    expect(route).toMatch(/requirePermission\(actor, 'users\.write'\)/);
  });

  it('writes the balance and the audit row in one transaction', () => {
    expect(route).toMatch(/prisma\.\$transaction\(async \(tx\) => \{/);
    const tx = route.slice(route.indexOf('prisma.$transaction'));
    expect(tx).toMatch(/creditClubWallet\(tx,/);
    expect(tx).toMatch(/clubAudit\(tx,/);
    expect(route).toMatch(/action: 'CLUB_CHIPS_CREDITED'/);
    expect(route).toMatch(/reason: body\.reason/);
  });

  it('is a ledger adjustment with a reason and an idempotency key', () => {
    expect(route).toMatch(/type: 'ADJUSTMENT'/);
    expect(route).toMatch(/refType: 'admin_credit'/);
    expect(route).toMatch(/idempotencyKey,/);
    expect(route).toMatch(/note: body\.reason/);
    expect(route).toMatch(/requestId: z\.string\(\)\.min\(8\)/);
  });

  it('caps the amount and refuses anything that is not a whole positive amount', () => {
    expect(route).toMatch(/MAX_SINGLE_CREDIT = 1_000_000/);
    expect(route).toMatch(/amount: z\.number\(\)\.int\(\)\.positive\(\)\.max\(MAX_SINGLE_CREDIT\)/);
  });

  it('does not touch the deposit or withdrawal paths, and does not edit the wallet module', () => {
    for (const forbidden of ['club/deposit', 'club/withdraw', 'agent/payouts', 'wallet.ts']) {
      expect(route.includes(forbidden), `credit route must not reference ${forbidden}`).toBe(false);
    }
    expect(route).toMatch(/from '@\/lib\/club\/wallet'/);
  });

  it('creates a club account with the same wallet and fairness seed as signup', () => {
    expect(accounts).toMatch(/export async function POST/);
    expect(accounts).toMatch(/hashClubPassword/);
    expect(accounts).toMatch(/ensureClubWallet\(account\.id\)/);
    expect(accounts).toMatch(/getOrCreateClubSeed\(account\.id\)/);
    expect(accounts).toMatch(/action: 'CLUB_ACCOUNT_CREATED_BY_ADMIN'/);
  });

  it('is reachable from the admin menu, and the page asks for a reason before crediting', () => {
    expect(nav).toMatch(/href: '\/admin\/club'/);
    expect(page).toMatch(/tab === 'accounts'/);
    expect(page).toMatch(/السبب مطلوب/);
    expect(page).toMatch(/\/api\/admin\/club\/credit/);
  });
});
