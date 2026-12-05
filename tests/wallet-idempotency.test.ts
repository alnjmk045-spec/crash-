import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';

const read = (p: string) => readFileSync(p, 'utf8');

describe('wallet entry idempotency', () => {
  const schema = read('prisma/schema.prisma');
  const model = schema.slice(
    schema.indexOf('model WalletEntry {'),
    schema.indexOf('model ', schema.indexOf('model WalletEntry {') + 10)
  );
  const lib = read('src/lib/wallet.ts');
  const migration = read('prisma/migrations/20261282000000_wallet_entry_idempotency/migration.sql');

  it('puts the key on its own unique column, not on (refType, refId)', () => {
    expect(model).toMatch(/idempotencyKey\s+String\?\s+@unique/);
    // A plain unique (refType, refId) would break the two-leg writes.
    expect(model).toMatch(/@@index\(\[refType, refId\]\)/);
    expect(model).not.toMatch(/@@unique\(\[refType, refId\]\)/);
  });

  it('ships an additive, reversible migration that backfills the old key-in-refId rows', () => {
    expect(migration).toMatch(/ADD COLUMN "idempotencyKey" TEXT/);
    expect(migration).toMatch(/UPDATE "WalletEntry"[\s\S]*"refType" = 'daily-demo'/);
    expect(migration).toMatch(/CREATE UNIQUE INDEX "WalletEntry_idempotencyKey_key"/);
    expect(migration).toMatch(/Rollback:/);
  });

  it('checks the key before writing and stores it on the entry', () => {
    expect(lib).toMatch(/findUnique\(\{\s*where: \{ idempotencyKey: key \}/);
    expect(lib).toMatch(/idempotencyKey: idempotencyKey \?\? null/);
  });

  it('turns a lost race into a replay instead of a double write', () => {
    expect(lib).toMatch(/function isUniqueViolation/);
    expect(lib).toMatch(/code === 'P2002'/);
    expect(lib).toMatch(/applied: false, entryId: existing\.id/);
  });

  it('gives each transfer leg its own key so the pair can repeat', () => {
    expect(lib).toMatch(/idempotencyKey: idempotencyKey \? `\$\{idempotencyKey\}:out` : undefined/);
    expect(lib).toMatch(/idempotencyKey: idempotencyKey \? `\$\{idempotencyKey\}:in` : undefined/);
  });

  it('has every caller with a natural key pass one', () => {
    const sports = read('src/lib/sports.ts');
    expect(sports).toMatch(/idempotencyKey: `sports-stake:\$\{prediction\.id\}`/);
    expect(sports).toMatch(/idempotencyKey: `sports-win:\$\{p\.id\}`/);

    const offerwall = read('src/lib/offerwall.ts');
    expect(offerwall).toMatch(/idempotencyKey: `offerwall:\$\{input\.network\}:\$\{input\.transactionId\}`/);
    expect(offerwall).toMatch(/idempotencyKey: `offerwall-reversal:\$\{network\}:\$\{transactionId\}`/);
    expect(offerwall).toMatch(/idempotencyKey: `redemption:\$\{redemption\.id\}`/);
    expect(offerwall).toMatch(/idempotencyKey: `redemption-refund:\$\{row\.id\}`/);

    expect(lib).toMatch(/idempotencyKey: `demo:\$\{day\}`/);
    expect(read('src/lib/balance-requests.ts')).toMatch(/idempotencyKey: `balreq:\$\{r\.id\}`/);
  });

  it('does not invent a key where there is no natural one', () => {
    // An admin adjustment is a fresh intent each click; a Date.now() key
    // protects nothing and just fills the column.
    const admin = read('src/app/api/admin/[...path]/route.ts');
    expect(admin).not.toMatch(/idempotencyKey: `admin-wallet:/);
  });
});
