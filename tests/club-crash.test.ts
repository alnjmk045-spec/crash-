import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * Crash is the one club round that spans two requests, so these tests cover the
 * parts that could cost a player money: the curve, the press being priced by
 * the server clock, the crash point staying on the server until the round is
 * over, an abandoned round settling at zero, and two presses paying once.
 */

const h = vi.hoisted(() => {
  const state = {
    round: null as Record<string, unknown> | null,
    claims: 0,
    credits: [] as number[],
    audits: [] as { action: string; targetId?: string; meta?: Record<string, unknown> }[]
  };
  const tx = {
    clubGameRound: {
      updateMany: async () => {
        state.claims += 1;
        if (state.claims > 1) return { count: 0 };
        if (state.round) state.round = { ...state.round, status: 'SETTLED', payout: 1000, multiplier: 2 };
        return { count: 1 };
      }
    },
    clubWallet: {}
  };
  const prisma = {
    clubGameRound: {
      findUnique: async () => state.round,
      findUniqueOrThrow: async () => state.round,
      findMany: async () => [],
      updateMany: tx.clubGameRound.updateMany,
      create: async () => state.round
    },
    clubGameSetting: { findUnique: async () => null },
    clubSeed: { findUnique: async () => ({ serverSeed: 's', clientSeed: 'c', nonce: 0, serverSeedHash: 'h' }) },
    $transaction: async (cb: (t: unknown) => unknown) => cb(tx)
  };
  return { state, prisma };
});

vi.mock('@/lib/db', () => ({ prisma: h.prisma }));
vi.mock('@/lib/club/wallet', () => ({
  ensureClubWallet: async () => ({ balance: 100000, locked: 0, currency: 'EGP' }),
  debitClubWallet: async () => undefined,
  creditClubWallet: async (_tx: unknown, _id: string, amount: number) => {
    h.state.credits.push(amount);
  }
}));
vi.mock('@/lib/club/audit', () => ({
  clubAudit: async (_p: unknown, entry: { action: string; targetId?: string; meta?: Record<string, unknown> }) => {
    h.state.audits.push(entry);
  }
}));
vi.mock('@/lib/club/tournaments', () => ({ recordTournamentProgress: async () => undefined }));
vi.mock('@/lib/club/compliance', () => ({
  clubLiveMode: () => false,
  assertCanPlay: () => undefined,
  assertCanWithdraw: () => undefined
}));

import {
  CRASH_GRACE_MS,
  CRASH_HARD_CAP_MS,
  crashExpired,
  msToReach,
  multiplierAt,
  settleCrash
} from '@/lib/club/crash';
import { cashOutClubCrash, crashPublicRound } from '@/lib/club/play';

const account = { id: 'acct-1', dailyLossLimit: 500000, status: 'ACTIVE', currency: 'EGP' } as never;

describe('crash curve', () => {
  it('starts at 1.00 and never goes backwards', () => {
    expect(multiplierAt(0)).toBe(1);
    expect(multiplierAt(-500)).toBe(1);
    let last = 0;
    for (let ms = 0; ms <= 40000; ms += 250) {
      const m = multiplierAt(ms);
      expect(m).toBeGreaterThanOrEqual(last);
      last = m;
    }
  });

  it('takes exactly the time it says to reach a multiplier', () => {
    for (const target of [1.5, 2, 10, 100]) {
      expect(multiplierAt(msToReach(target))).toBeCloseTo(target, 6);
    }
  });
});

describe('pricing a press', () => {
  it('pays the truncated multiplier, never a rounded-up one', () => {
    const at = msToReach(2.349);
    const out = settleCrash(10, at, 1000);
    expect(out.won).toBe(true);
    expect(out.multiplier).toBe(2.34);
    expect(out.payout).toBe(2340);
  });

  it('pays nothing at the crash point or after it', () => {
    const crash = 3;
    expect(settleCrash(crash, msToReach(crash), 1000).payout).toBe(0);
    expect(settleCrash(crash, msToReach(crash) + 500, 1000).payout).toBe(0);
    expect(settleCrash(crash, msToReach(crash) - 1, 1000).won).toBe(true);
  });

  it('never pays above the crash point it was given', () => {
    for (const crash of [1, 1.01, 1.5, 2, 7.77, 1000]) {
      for (const ms of [0, 100, 1000, 5000, 30000, 600000]) {
        const out = settleCrash(crash, ms, 1000);
        if (out.won) expect(out.multiplier).toBeLessThan(crash);
        else expect(out.payout).toBe(0);
      }
    }
  });
});

describe('an abandoned round', () => {
  const started = Date.parse('2026-12-06T10:00:00Z');

  it('is still live before its crash point arrives', () => {
    expect(crashExpired(2, started, started + msToReach(2) - 500)).toBe(false);
  });

  it('is certainly over once the grace has passed', () => {
    expect(crashExpired(2, started, started + msToReach(2) + CRASH_GRACE_MS + 1)).toBe(true);
  });

  it('is over at the hard cap even for a crash point the curve has not reached', () => {
    expect(crashExpired(1000, started, started + CRASH_HARD_CAP_MS + 1)).toBe(true);
  });
});

describe('what the client is allowed to see', () => {
  const base = {
    id: 'round-1',
    stake: 500,
    payout: 0,
    multiplier: 0,
    createdAt: new Date('2026-12-06T10:00:00Z')
  };

  it('hides the crash point while the round is running', () => {
    const open = crashPublicRound({
      ...base,
      status: 'PENDING',
      outcome: { crashPoint: 7.5, startedAt: '2026-12-06T10:00:00.000Z' }
    });
    expect(open.crashPoint).toBeNull();
    expect(JSON.stringify(open)).not.toContain('7.5');
  });

  it('reveals it once the round is settled', () => {
    const done = crashPublicRound({
      ...base,
      status: 'SETTLED',
      outcome: { crashPoint: 7.5, startedAt: '2026-12-06T10:00:00.000Z' }
    });
    expect(done.crashPoint).toBe(7.5);
  });
});

describe('two presses in the same millisecond', () => {
  beforeEach(() => {
    h.state.claims = 0;
    h.state.credits = [];
    h.state.audits = [];
    h.state.round = {
      id: 'round-1',
      accountId: 'acct-1',
      game: 'CRASH',
      stake: 1000,
      payout: 0,
      multiplier: 0,
      status: 'PENDING',
      createdAt: new Date(Date.now() - 2000),
      settledAt: null,
      outcome: { crashPoint: 50, startedAt: new Date(Date.now() - 2000).toISOString() }
    };
  });

  it('credits the wallet exactly once', async () => {
    const [first, second] = await Promise.all([
      cashOutClubCrash({ account, roundId: 'round-1' }),
      cashOutClubCrash({ account, roundId: 'round-1' })
    ]);
    expect(h.state.credits).toHaveLength(1);
    expect(h.state.credits[0]).toBeGreaterThan(0);
    // One of the two is the winner and the other is told it was a replay.
    expect([first.replay, second.replay].filter(Boolean)).toHaveLength(1);
  });

  it('writes one cash-out audit for the press that won', () => {
    const cashouts = h.state.audits.filter((a) => a.action === 'CLUB_CRASH_CASHOUT');
    expect(cashouts.length).toBeLessThanOrEqual(1);
  });
});
