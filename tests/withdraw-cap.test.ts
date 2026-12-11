import { beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'fs';

const state = vi.hoisted(() => ({ rows: [] as { amountCents: number; requestedAt: Date }[] }));

vi.mock('@/lib/db', () => ({
  prisma: {
    payout: {
      findMany: async () => state.rows
    }
  }
}));

import { withdrawalWindow, WITHDRAW_WINDOW_MS } from '@/lib/earnings';

const read = (p: string) => readFileSync(p, 'utf8');
const CAP = 50_000; // 500 EGP
const hoursAgo = (h: number) => new Date(Date.now() - h * 60 * 60 * 1000);

describe('withdrawalWindow', () => {
  beforeEach(() => {
    state.rows = [];
  });

  it('reports an empty window as fully available', async () => {
    const w = await withdrawalWindow('u1', CAP, 10_000);
    expect(w).toEqual({ usedCents: 0, remainingCents: CAP, resetsAt: null });
  });

  it('lets a request through while it fits under the cap', async () => {
    state.rows = [{ amountCents: 30_000, requestedAt: hoursAgo(3) }];
    const w = await withdrawalWindow('u1', CAP, 20_000);
    expect(w.usedCents).toBe(30_000);
    expect(w.remainingCents).toBe(20_000);
    expect(w.resetsAt).toBeNull();
  });

  it('refuses past the cap and says when the oldest request ages out', async () => {
    const oldest = hoursAgo(5);
    state.rows = [{ amountCents: 50_000, requestedAt: oldest }];
    const w = await withdrawalWindow('u1', CAP, 10_000);
    expect(w.resetsAt?.getTime()).toBe(oldest.getTime() + WITHDRAW_WINDOW_MS);
  });

  it('frees room as each request leaves the rolling window', async () => {
    const first = hoursAgo(20);
    const second = hoursAgo(2);
    state.rows = [
      { amountCents: 30_000, requestedAt: first },
      { amountCents: 20_000, requestedAt: second }
    ];
    // 50k used; asking 30k needs 30k of room, so both must age out... only the
    // first 30k frees enough for a 30k request under a 50k cap? No: 50-30+30=50,
    // which fits, so the first request's expiry is the answer.
    const w = await withdrawalWindow('u1', CAP, 30_000);
    expect(w.usedCents).toBe(50_000);
    expect(w.resetsAt?.getTime()).toBe(first.getTime() + WITHDRAW_WINDOW_MS);
  });

  it('treats a zero cap as no cap', async () => {
    state.rows = [{ amountCents: 99_000, requestedAt: hoursAgo(1) }];
    const w = await withdrawalWindow('u1', 0, 99_000);
    expect(w.resetsAt).toBeNull();
  });
});

describe('daily withdrawal cap wiring', () => {
  const settings = read('src/lib/settings.ts');
  const route = read('src/app/api/earnings/payout/route.ts');
  const earningsRoute = read('src/app/api/earnings/route.ts');
  const adminSettings = read('src/app/admin/settings/page.tsx');
  // The wallet page is a server gate that renders WalletClient, so the copy a
  // member actually reads lives in the client component.
  const walletPage = read('src/app/wallet/WalletClient.tsx');
  const migration = read('prisma/migrations/20261282000001_payout_window_index/migration.sql');

  it('defaults to 500 EGP in settings, changeable without a deploy', () => {
    expect(settings).toMatch(/dailyWithdrawCapCents: number;/);
    expect(settings).toMatch(/dailyWithdrawCapCents: 50000/);
    expect(adminSettings).toMatch(/'dailyWithdrawCapCents'/);
  });

  it('enforces the cap on the payout route, before the payout is created', () => {
    const check = route.indexOf('withdrawalWindow(user.id, cap, body.amountCents)');
    const create = route.indexOf('prisma.payout.create(');
    expect(check).toBeGreaterThan(0);
    expect(create).toBeGreaterThan(check);
    expect(route).toMatch(/'DAILY_WITHDRAW_CAP'/);
  });

  it('refuses with the cap and the reset time in Arabic', () => {
    expect(route).toMatch(/الحد الأقصى للسحب \$\{capEgp\} جنيه كل 24 ساعة/);
    expect(route).toMatch(/تقدر تسحب تاني بعد \$\{when\}/);
    expect(route).toMatch(/timeZone: 'Africa\/Cairo'/);
  });

  it('leaves the one-pending-payout rule untouched', () => {
    expect(route).toMatch(/status: \{ in: \['REQUESTED', 'APPROVED', 'PROCESSING'\] \}/);
    expect(route).toMatch(/'PAYOUT_PENDING'/);
    // No KYC and no per-request maximum were added.
    expect(route).not.toMatch(/kyc|identity|perRequest/i);
  });

  it('tells the member the cap in the earnings payload and on the wallet page', () => {
    expect(earningsRoute).toMatch(/dailyWithdrawCapCents: settings\.dailyWithdrawCapCents/);
    expect(walletPage).toContain('الحد الأقصى للسحب');
    expect(walletPage).toContain('fmtMoney(earnings.dailyWithdrawCapCents)');
    // and the figure it prints is the one the payload carries, not a constant
    expect(earningsRoute).toContain('dailyWithdrawCapCents: settings.dailyWithdrawCapCents');
  });

  it('indexes the rolling window query additively', () => {
    expect(migration).toMatch(/CREATE INDEX "Payout_userId_requestedAt_idx"/);
    expect(migration).toMatch(/Rollback:/);
  });
});
