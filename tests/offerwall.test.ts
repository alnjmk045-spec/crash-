import { createHash, createHmac } from 'crypto';
import { existsSync, readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';
import { canonicalQuery, creditsFor, isReversal, verifyPostback } from '../src/lib/offerwall';

const src = (p: string) => readFileSync(join(__dirname, '..', 'src', p), 'utf8');
const repo = (p: string) => readFileSync(join(__dirname, '..', p), 'utf8');

const SECRET = 'test-secret';

describe('offerwall postback signature', () => {
  const params = { userId: 'u1', transaction_id: 'tx-1', amount: '0.50' };
  const query = 'userId=u1&transaction_id=tx-1&amount=0.50';

  it('accepts an HMAC-SHA256 signature over the sorted query', () => {
    const sig = createHmac('sha256', SECRET).update(canonicalQuery(query)).digest('hex');
    expect(verifyPostback(SECRET, { ...params, sig }, query)).toBe(true);
  });

  it('accepts the md5(secret + transaction id) scheme', () => {
    const sig = createHash('md5').update(`${SECRET}tx-1`).digest('hex');
    expect(verifyPostback(SECRET, { ...params, sig }, query)).toBe(true);
  });

  it('accepts a shared token carried in the postback URL', () => {
    expect(verifyPostback(SECRET, { ...params, key: SECRET }, query)).toBe(true);
  });

  it('rejects a wrong signature, a missing signature and an empty secret', () => {
    expect(verifyPostback(SECRET, { ...params, sig: 'deadbeef' }, query)).toBe(false);
    expect(verifyPostback(SECRET, params, query)).toBe(false);
    expect(verifyPostback('', { ...params, key: '' }, query)).toBe(false);
  });

  it('treats the reversal statuses as reversals', () => {
    for (const status of ['0', 'reversal', 'chargeback', 'refunded']) {
      expect(isReversal({ status })).toBe(true);
    }
    expect(isReversal({ status: '1' })).toBe(false);
    expect(isReversal({ type: 'credit' })).toBe(false);
  });

  it('converts network units into credits at the configured rate', () => {
    expect(creditsFor(50, 100)).toBe(50);
    expect(creditsFor(0, 100)).toBe(0);
    expect(creditsFor(100, 250)).toBe(250);
  });
});

describe('offerwall money boundaries', () => {
  it('credits only the OFFER wallet', () => {
    const lib = src('lib/offerwall.ts');
    expect(lib).toContain("kind: 'OFFER'");
    expect(lib).not.toContain("kind: 'PLAY'");
    expect(lib).not.toContain('pointsBalance');
  });

  it('never touches redeem, payout or transfer routes', () => {
    for (const file of ['lib/offerwall.ts', 'app/api/offerwall/config/route.ts', 'app/api/offerwall/postback/[network]/route.ts']) {
      const text = src(file);
      expect(text).not.toContain('points/redeem');
      expect(text).not.toContain('earnings/payout');
      expect(text).not.toContain('wallet/transfer');
    }
  });

  it('keeps offer credits out of transfers', () => {
    expect(src('lib/wallet.ts')).toContain("if (from === 'OFFER' || to === 'OFFER')");
  });

  it('is idempotent per network transaction id and handles reversals', () => {
    const lib = src('lib/offerwall.ts');
    expect(lib).toContain('network_transactionId');
    expect(lib).toContain('export async function reverseConversion');
    expect(repo('prisma/schema.prisma')).toContain('@@unique([network, transactionId])');
  });

  it('ships guarded migrations for the wallet kind and the conversions table', () => {
    const kind = 'prisma/migrations/20261236000000_offerwall_wallet_kind/migration.sql';
    const table = 'prisma/migrations/20261237000000_offerwall_conversions/migration.sql';
    expect(existsSync(join(__dirname, '..', kind))).toBe(true);
    expect(existsSync(join(__dirname, '..', table))).toBe(true);
    expect(repo(kind)).toContain("ADD VALUE IF NOT EXISTS 'OFFER'");
    expect(repo(table)).toContain('CREATE TABLE IF NOT EXISTS "OfferwallConversion"');
  });
});

describe('offerwall surfaces', () => {
  it('verifies the signature before crediting anything', () => {
    const route = src('app/api/offerwall/postback/[network]/route.ts');
    const body = route.slice(route.indexOf('async function handle'));
    expect(body.indexOf('verifyPostback')).toBeGreaterThan(-1);
    expect(body.indexOf('verifyPostback')).toBeLessThan(body.indexOf('creditConversion'));
    expect(route).toContain("return text('0', 403)");
  });

  it('serves the wall to a signed-in member only', () => {
    expect(src('app/api/offerwall/config/route.ts')).toContain('requireUser()');
    expect(src('app/offers-wall/page.tsx')).toContain('<iframe');
  });

  it('gives admins conversions and a write-only secret field', () => {
    const route = src('app/api/admin/offerwall/route.ts');
    expect(route).toContain("requirePermission(user, 'reports.read')");
    expect(route).toContain("requirePermission(user, 'settings.write')");
    expect(route).toContain('secretSet');
    expect(route).not.toContain('secret: config.networks');
    expect(src('app/admin/offerwall/page.tsx')).toContain('type="password"');
    expect(src('components/admin/nav.ts')).toContain("href: '/admin/offerwall'");
  });
});
