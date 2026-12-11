import { readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';
import { topUpCents, TOPUP_POINTS_REASON } from '@/lib/topups';

const read = (rel: string) => readFileSync(join(__dirname, '..', rel), 'utf8');

describe('what a member owes for points', () => {
  it('is the rate per 1000, in piastres', () => {
    expect(topUpCents(1000, 12)).toBe(1200);
    expect(topUpCents(5000, 12)).toBe(6000);
    expect(topUpCents(250, 12)).toBe(300);
  });

  it('rounds up, so a fractional rate never leaves the platform short', () => {
    expect(topUpCents(1, 12.345)).toBe(Math.ceil((1 * 12.345 * 100) / 1000));
    expect(topUpCents(3, 1.005)).toBe(Math.ceil((3 * 1.005 * 100) / 1000));
  });

  it('refuses a request with no positive whole number of points', () => {
    expect(() => topUpCents(0, 12)).toThrow();
    expect(() => topUpCents(-5, 12)).toThrow();
    expect(() => topUpCents(1.5, 12)).toThrow();
  });

  it('refuses to price anything before the owner has set a rate', () => {
    expect(() => topUpCents(1000, 0)).toThrow();
  });
});

describe('points only arrive when the owner confirms the money did', () => {
  const lib = read('src/lib/topups.ts');

  it('the confirmation is the only writer of points', () => {
    const awardCalls = lib.match(/awardPoints\(/g) ?? [];
    expect(awardCalls).toHaveLength(1);
    // and it sits inside the decision, not in the member's own filing path
    const filing = lib.slice(lib.indexOf('export async function createTopUpRequest'), lib.indexOf('export async function cancelTopUpRequest'));
    expect(filing).not.toContain('awardPoints');
    expect(filing).not.toContain('pointsBalance');
  });

  it('credits with its own ledger reason, not a generic adjustment', () => {
    expect(TOPUP_POINTS_REASON).toBe('TOPUP_CONFIRMED');
    expect(lib).toContain('reason: TOPUP_POINTS_REASON');
  });

  it('credits exactly once, keyed to the request', () => {
    expect(lib).toContain('idempotencyKey: `topup:${req.id}`');
    expect(lib).toContain("where: { id: req.id, status: 'PENDING' }");
    expect(lib).toContain("if (claimed.count === 0) throw new ApiError(409");
  });

  it('credits inside the same transaction as the status flip, so neither can land alone', () => {
    // No manual rollback to get wrong: the flip, the ledger row and the link
    // between them commit together or not at all.
    expect(lib).toContain('await prisma.$transaction(async (tx) => {');
    expect(lib).toContain('tx');
    expect(lib).not.toContain("data: { status: 'PENDING', reviewerId: null, decidedAt: null }");
    expect(lib.indexOf('awardPoints(')).toBeGreaterThan(lib.indexOf('await prisma.$transaction(async (tx) => {'));
  });

  it('never boosts a purchase: points bought with money are paid at face value', () => {
    const award = lib.slice(lib.indexOf('awardPoints('), lib.indexOf('return res.entry.id'));
    expect(award).not.toContain('boost: true');
  });
});

describe('the screen stays shut until there is somewhere to send money', () => {
  const lib = read('src/lib/topups.ts');

  it('needs a filled payment route and a rate', () => {
    expect(lib).toContain('open: closedReason === null');
    expect(lib).toContain('.filter((r) => r.handle.length > 0)');
  });

  it('refuses a request filed while the screen is shut', () => {
    expect(lib).toContain("if (!config.open) {");
    expect(lib).toContain("'TOPUP_CLOSED'");
  });

  it('never invents a price: the rate comes from settings only', () => {
    expect(lib).toContain('s.topupEgpPer1000Points');
    expect(lib).not.toMatch(/EGP_PER_1000\s*=\s*\d/);
  });
});

describe('the flow keeps one request per member waiting', () => {
  const lib = read('src/lib/topups.ts');

  it('refuses a second waiting request', () => {
    expect(lib).toContain("where: { userId: args.userId, status: 'PENDING' }");
    expect(lib).toContain("'TOPUP_PENDING'");
  });

  it('fixes the price into the request when it is filed', () => {
    expect(lib).toContain('const amountCents = topUpCents(points, config.egpPer1000Points)');
  });

  it('lets the member cancel only their own waiting request', () => {
    expect(lib).toContain('where: { id: args.id, userId: args.userId, status: \'PENDING\' }');
  });
});

describe('the admin side edits the rate and decides one request at a time', () => {
  const route = read('src/app/api/admin/[...path]/route.ts');

  it('saves the rate as three settings, never touching a waiting request', () => {
    expect(route).toContain("setSetting('topupEgpPer1000Points'");
    expect(route).toContain("setSetting('topupMinPoints'");
    expect(route).toContain("setSetting('topupMaxPoints'");
  });

  it('requires the settings permission to read or write', () => {
    expect(route).toContain("case 'topups': {");
    expect(route).toContain("await requirePermission(actor, 'settings.write');");
  });
});

describe('a waiting request cannot block a member forever', () => {
  const lib = read('src/lib/topups.ts');

  it('ages out a request nobody decided', () => {
    expect(lib).toContain('TOPUP_PENDING_TTL_HOURS');
    expect(lib).toContain('export async function expireStaleTopUps');
    expect(lib).toContain("status: 'EXPIRED'");
    // the expiry path credits nothing: no ledger, no balance
    const expire = lib.slice(lib.indexOf('export async function expireStaleTopUps'), lib.indexOf('export type TopUpClosedReason'));
    expect(expire).not.toContain('awardPoints');
    expect(expire).not.toContain('pointsBalance');
  });

  it('clears the ghosts before deciding whether a member already has one waiting', () => {
    expect(lib).toContain('await expireStaleTopUps(args.userId)');
    expect(lib.indexOf('await expireStaleTopUps(args.userId)')).toBeLessThan(
      lib.indexOf("const pending = await prisma.topUpRequest.findFirst")
    );
  });

  it('refuses to credit a request that already aged out', () => {
    expect(lib).toContain('topUpIsStale(req.createdAt)');
    expect(lib).toContain("'TOPUP_EXPIRED'");
    expect(lib.indexOf('topUpIsStale(req.createdAt)')).toBeLessThan(lib.indexOf('await prisma.$transaction(async (tx) => {'));
  });
});

describe('the buy price cannot drop to the redeem value by accident', () => {
  const route = read('src/app/api/admin/[...path]/route.ts');

  it('checks the price on the server, where the screen cannot skip it', () => {
    expect(route).toContain('1000 / POINTS_PER_EGP');
    expect(route).toContain("'TOPUP_RATE_BELOW_REDEEM'");
  });

  it('can only be passed on purpose, never by leaving a field out', () => {
    expect(route).toContain('body.forceBelowRedeem !== true');
  });
});
