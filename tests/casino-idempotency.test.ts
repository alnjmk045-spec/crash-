import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';

const read = (p: string) => readFileSync(p, 'utf8');

describe('casino bet idempotency', () => {
  const schema = read('prisma/schema.prisma');
  const betModel = schema.slice(schema.indexOf('model CasinoBet {'), schema.indexOf('model ', schema.indexOf('model CasinoBet {') + 10));
  const lib = read('src/lib/casino.ts');
  const route = read('src/app/api/casino/bet/route.ts');
  const migration = read('prisma/migrations/20261226000000_casino_bet_idempotency/migration.sql');

  it('gives the bet a unique idempotency key in the database', () => {
    expect(betModel).toMatch(/idempotencyKey\s+String\?\s+@unique/);
    expect(migration).toMatch(/CREATE UNIQUE INDEX "CasinoBet_idempotencyKey_key"/);
    expect(migration).toMatch(/ADD COLUMN "idempotencyKey" TEXT/);
  });

  it('checks the key before it settles anything', () => {
    const check = lib.indexOf('casinoBet.findUnique({ where: { idempotencyKey: requestId } })');
    const settle = lib.indexOf('await tx.casinoBet.create(');
    expect(check).toBeGreaterThan(0);
    expect(settle).toBeGreaterThan(check);
  });

  it('stores the key on the settled bet', () => {
    expect(lib).toMatch(/idempotencyKey: requestId \?\? null/);
  });

  it('accepts the key from the body or the Idempotency-Key header', () => {
    expect(route).toMatch(/requestId: z\.string\(\)\.min\(8\)\.max\(64\)\.optional\(\)/);
    expect(route).toMatch(/body\.requestId \?\? req\.headers\.get\('idempotency-key'\)/);
  });
});
