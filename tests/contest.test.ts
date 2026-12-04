import { readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';
import { contestSchema, contestStatus } from '../src/lib/contest';

const src = (p: string) => readFileSync(join(__dirname, '..', 'src', p), 'utf8');

describe('contests', () => {
  it('validates a title, prize and a window that ends after it starts', () => {
    const ok = contestSchema.safeParse({
      title: 'مسابقة الأسبوع',
      prize: '٥٠٠ جنيه',
      topN: 3,
      startsAt: '2026-12-04T18:00:00Z',
      endsAt: '2026-12-11T18:00:00Z'
    });
    expect(ok.success).toBe(true);
    expect(contestSchema.safeParse({ title: 'قصير', prize: 'x', startsAt: '2026-12-04T18:00:00Z', endsAt: '2026-12-11T18:00:00Z' }).success).toBe(false);
    expect(
      contestSchema.safeParse({
        title: 'مسابقة الأسبوع',
        prize: '٥٠٠ جنيه',
        startsAt: '2026-12-11T18:00:00Z',
        endsAt: '2026-12-04T18:00:00Z'
      }).success
    ).toBe(false);
  });

  it('reads status from the window, so the contest is time-boxed', () => {
    const c = { startsAt: new Date('2026-12-04T18:00:00Z'), endsAt: new Date('2026-12-11T18:00:00Z') };
    expect(contestStatus(c, new Date('2026-12-01T00:00:00Z'))).toBe('upcoming');
    expect(contestStatus(c, new Date('2026-12-06T00:00:00Z'))).toBe('active');
    expect(contestStatus(c, new Date('2026-12-12T00:00:00Z'))).toBe('ended');
  });

  it('ranks from the points ledger only — no points are emitted and adjustments are excluded', () => {
    const lib = src('lib/contest.ts');
    expect(lib).toContain('PointsLedger');
    expect(lib).toContain("<> 'ADMIN_ADJUSTMENT'");
    expect(lib).not.toContain('awardPoints');
    expect(lib).not.toContain('points/redeem');
    expect(lib).not.toContain('earnings/payout');
  });

  it('is public to read, settings.write to create, and linked in admin nav', () => {
    expect(src('app/api/contest/route.ts')).not.toContain('requireUser');
    expect(src('app/api/admin/contest/route.ts')).toContain("requirePermission(user, 'settings.write')");
    expect(src('components/admin/nav.ts')).toContain('/admin/contest');
    expect(src('app/contest/page.tsx')).toContain('/api/contest');
  });
});
