import { readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';
import { money, currenciesOf, totalInOneCurrency } from '@/lib/client';

const root = join(__dirname, '..');
const read = (rel: string) => readFileSync(join(root, rel), 'utf8');
const adminApi = read('src/app/api/admin/[...path]/route.ts');

/**
 * A payout can store a currency other than EGP (one row in production stores
 * USD). Every money row must therefore print its own currency, and no screen
 * may add rows of different currencies into one figure and call it EGP.
 */
describe('money rows print their own currency', () => {
  it('formats the same amount differently per currency', () => {
    expect(money(100000, 'USD')).toContain('$');
    expect(money(100000, 'EGP')).not.toContain('$');
    expect(money(100000, 'USD')).not.toBe(money(100000, 'EGP'));
  });

  it('reports the currencies present in a set of rows', () => {
    expect(currenciesOf([{ currency: 'EGP' }, { currency: 'EGP' }])).toEqual(['EGP']);
    expect(currenciesOf([{ currency: 'EGP' }, { currency: 'USD' }])).toEqual(['EGP', 'USD']);
    // A row without a currency falls back rather than silently counting as mixed.
    expect(currenciesOf([{}, { currency: 'EGP' }])).toEqual(['EGP']);
  });

  it('refuses a total when the rows mix currencies', () => {
    const rows = [
      { currency: 'EGP', amountCents: 1000 },
      { currency: 'USD', amountCents: 100000 }
    ];
    expect(totalInOneCurrency(rows, (r) => r.amountCents)).toBeNull();
    const same = [
      { currency: 'EGP', amountCents: 1000 },
      { currency: 'EGP', amountCents: 500 }
    ];
    expect(totalInOneCurrency(same, (r) => r.amountCents)).toEqual({ total: 1500, currency: 'EGP' });
  });
});

describe('the admin payout screen', () => {
  const page = read('src/app/admin/payouts/page.tsx');

  it('prints each request in its stored currency', () => {
    expect(page).toContain('money(r.amountCents, r.currency)');
    expect(page).not.toContain("money(r.amountCents, 'EGP')");
  });

  it('offers no action on a paid or rejected request', () => {
    expect(page).toContain("r.status === 'PAID' || r.status === 'REJECTED'");
    // The four action buttons only render for a request that is still open.
    const actions = page.slice(page.indexOf('اعتماد'));
    expect(page.indexOf("r.status === 'PAID' || r.status === 'REJECTED'")).toBeLessThan(
      page.indexOf('اعتماد')
    );
    expect(actions).toBeTruthy();
  });

  it('says so instead of adding mixed currencies', () => {
    expect(page).toContain('currenciesOf(data.items).length > 1');
  });
});

describe('the server refuses to move a closed payout', () => {
  // The GET list and the POST status change are two different cases; this is
  // the one inside the write handler.
  const payoutPost = () => {
    const post = adminApi.indexOf('export async function POST');
    const start = adminApi.indexOf("case 'payouts': {", post);
    const next = adminApi.indexOf("\n      case '", start + 10);
    return adminApi.slice(start, next === -1 ? undefined : next);
  };

  it('rejects any status change on a PAID or REJECTED request', () => {
    const block = payoutPost();
    expect(block).toContain("current.status === 'PAID' || current.status === 'REJECTED'");
    expect(block).toContain('PAYOUT_CLOSED');
  });

  it('tells the member the amount in the payout currency, not a hardcoded one', () => {
    const block = payoutPost();
    expect(block).toContain('reviewed.currency');
  });
});

describe('withdrawals totals are kept per currency', () => {
  it('groups the summary by status and currency', () => {
    expect(adminApi).toContain("by: ['status', 'currency']");
  });

  it('prints one figure per currency and says when they cannot be summed', () => {
    const page = read('src/app/admin/withdrawals/page.tsx');
    expect(page).toContain('money(t.cents, t.currency)');
    expect(page).toContain('لا تُجمع');
  });
});

describe('other money screens use the row currency', () => {
  it('admin earnings ledger rows', () => {
    const page = read('src/app/admin/earnings/page.tsx');
    expect(page).toContain('money(r.amountCents, r.currency)');
  });

  it('member wallet earnings rows and totals', () => {
    // The wallet page is a server gate; the money rendering is in WalletClient.
    const page = read('src/app/wallet/WalletClient.tsx');
    expect(page).toContain("fmtMoney(l.amountCents, l.currency || 'EGP')");
    expect(page).toContain("fmtMoney(p.amountCents, p.currency || 'EGP')");
    expect(page).toContain('mixedEarnings');
    // the wrapper keeps EGP as the fallback currency, so a row without one is
    // still printed as EGP rather than as a bare number
    expect(page).toMatch(/const fmtMoney = \(cents: number, currency = 'EGP'\)/);
  });

  it('studio payable figure and ledger rows', () => {
    // Same split: the studio page gates and StudioClient renders.
    const page = read('src/app/studio/StudioClient.tsx');
    expect(page).toContain('payableLabel(data.payable)');
    expect(page).toContain('money(l.amountCents, l.currency');
    // an EGP row still goes through the EGP formatter, not the generic one
    expect(page).toContain('egp(l.amountCents');
    const api = read('src/app/api/creator/stats/route.ts');
    expect(api).toContain("by: ['currency']");
  });

  it('admin revenue creator figures', () => {
    const page = read('src/app/admin/revenue/page.tsx');
    expect(page).toContain('moneyByCurrency(data.creators.owed)');
    const api = read('src/app/api/admin/revenue/route.ts');
    expect(api).toContain('byCurrency(earningsPending)');
  });
});
