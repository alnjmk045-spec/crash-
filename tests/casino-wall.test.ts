import { readdirSync, readFileSync, statSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';

/**
 * The casino runs on play-money chips (User.casinoBalance / CasinoLedger).
 * Chips must stay sealed off from points and from anything that can turn into
 * money. These tests fail if someone wires the two worlds together.
 */

const ROOT = join(__dirname, '..', 'src');

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}
const rel = (p: string) => p.slice(ROOT.length + 1).replace(/\\/g, '/');
/** Source with comments stripped, so docs may mention the rules without tripping them. */
const read = (p: string) =>
  readFileSync(p, 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '');

const all = walk(ROOT).filter((p) => /\.(ts|tsx)$/.test(p));

/** Casino-side code: the chips wallet, the game engine, casino API routes, casino UI. */
const casinoFiles = all.filter((p) => {
  const r = rel(p);
  return (
    r === 'lib/chips.ts' ||
    r === 'lib/casino.ts' ||
    r === 'lib/casinoCatalog.ts' ||
    r === 'lib/gameTheme.ts' ||
    r === 'lib/games/registry.ts' ||
    r.startsWith('lib/casino/') ||
    r.startsWith('app/casino/') ||
    r.startsWith('app/api/casino/') ||
    r.startsWith('components/casino/')
  );
});

/** Anything that can hold or move real value. */
const moneyFiles = all.filter((p) => {
  const r = rel(p);
  return (
    r === 'lib/points.ts' ||
    r === 'lib/earnings.ts' ||
    r === 'lib/wallet.ts' ||
    r === 'lib/membership.ts' ||
    r.startsWith('app/api/points/') ||
    r.startsWith('app/api/earnings/') ||
    r.startsWith('app/wallet/')
  );
});

describe('casino wall', () => {
  it('finds the files it is supposed to guard', () => {
    expect(casinoFiles.length).toBeGreaterThan(5);
    expect(moneyFiles.length).toBeGreaterThan(3);
  });

  it('casino code never touches points, earnings, redeem or payouts', () => {
    const banned = [
      /pointsBalance/,
      /pointsLedger/i,
      /earningsLedger/i,
      /awardPoints/,
      /from ['"]@?[./]*(?:lib\/)?points['"]/,
      /from ['"]@?[./]*(?:lib\/)?earnings['"]/,
      /api\/points/,
      /api\/earnings/,
      /\bredeem\b/i,
      /earnings\/payout/,
      /prisma\.payout/,
      /from ['"]@?[./]*(?:lib\/)?wallet['"]/,
      /api\/wallet/
    ];
    for (const f of casinoFiles) {
      const src = read(f);
      for (const re of banned) {
        expect(re.test(src), `${rel(f)} must not match ${re}`).toBe(false);
      }
    }
  });

  it('points, earnings and payout code never touch chips', () => {
    const banned = [/casinoBalance/, /casinoLedger/i, /lib\/chips/, /from ['"]\.\/chips['"]/, /creditChips|debitChips/];
    for (const f of moneyFiles) {
      const src = read(f);
      for (const re of banned) {
        expect(re.test(src), `${rel(f)} must not match ${re}`).toBe(false);
      }
    }
  });

  it('the redeem route is not reachable from chips code and has no chip reference', () => {
    const redeem = all.find((p) => rel(p) === 'app/api/points/redeem/route.ts');
    expect(redeem).toBeTruthy();
    expect(/casino|chips/i.test(read(redeem as string))).toBe(false);
  });

  it('chip writes only happen inside lib/chips.ts', () => {
    for (const f of all) {
      const r = rel(f);
      if (r === 'lib/chips.ts') continue;
      expect(/casinoBalance\s*:\s*\{\s*(increment|decrement)/.test(read(f)), `${r} writes chips directly`).toBe(false);
    }
  });

  it('every reference to casinoBalance lives in casino code or the schema-facing pages', () => {
    const allowed = new Set([...casinoFiles.map(rel), 'app/api/telegram/webhook/route.ts']);
    for (const f of all) {
      if (/casinoBalance/.test(read(f))) expect(allowed.has(rel(f)), `${rel(f)} reads chips`).toBe(true);
    }
  });

  it('players cannot transfer value between ledgers (no bridge into redeemable points)', () => {
    const wallet = read(all.find((p) => rel(p) === 'lib/wallet.ts') as string);
    const route = read(all.find((p) => rel(p) === 'app/api/wallet/transfer/route.ts') as string);
    expect(/TRANSFERS_DISABLED/.test(wallet)).toBe(true);
    expect(/transfer\(/.test(route)).toBe(false);
  });
});
