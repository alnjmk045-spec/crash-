import { readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';

const repo = (p: string) => readFileSync(join(__dirname, '..', p), 'utf8');

describe('money is gated behind a financial permission', () => {
  const api = repo('src/app/api/admin/[...path]/route.ts');
  const collect = repo('src/lib/command/collect.ts');
  const alerts = repo('src/app/api/admin/alerts/route.ts');
  const creators = repo('src/app/api/admin/creators/route.ts');
  const workflows = repo('src/app/api/admin/workflows/route.ts');
  const overviewPage = repo('src/app/admin/page.tsx');

  it('does not return pending earnings to a user without earnings.read', () => {
    const stats = api.slice(api.indexOf("case 'stats': {"), api.indexOf("case 'users': {\n        await requirePermission(actor, 'users.read');\n        const q ="));
    expect(stats).toContain("hasPermission({ ...actor, permissions: await permissionsFor(actor) }, 'earnings.read')");
    expect(stats).toContain('...(canEarnings ? { pendingEarningsCents:');
    // The aggregate must not run at all without the permission.
    expect(stats).toContain('canEarnings\n            ? prisma.earningsLedger.aggregate');
  });

  it('hides the tile on the overview page instead of showing a zero', () => {
    expect(overviewPage).toContain("typeof data.pendingEarningsCents === 'number'");
    expect(overviewPage).toContain('pendingEarningsCents?: number;');
  });

  it('drops money tiles from the live screen for a non-financial viewer', () => {
    expect(collect).toContain("const canEarnings = ctx.isRoot || perms.has('earnings.read')");
    expect(collect).toContain("const canPayouts = ctx.isRoot || perms.has('payouts.review')");
    expect(collect).toContain("...(canEarnings ? [{ label: 'أرباح معلّقة'");
    expect(collect).toContain("...(canPayouts\n      ? [{");
  });

  it('enforces each screen permission inside collectScreen, not only in callers', () => {
    expect(collect).toContain('const def = screenByKey(key);');
    expect(collect).toContain('if (def && !ctx.isRoot && !ctx.permissions.includes(def.permission))');
  });

  it('omits the payout queue from alerts without payouts.review', () => {
    expect(alerts).toContain("hasPermission({ ...user, permissions: await permissionsFor(user) }, 'payouts.review')");
    expect(alerts).toContain('...(canPayouts ? { payouts } : {})');
  });

  it('omits creator money without earnings.read', () => {
    expect(creators).toContain("'earnings.read'");
    expect(creators).toContain('...(canEarnings ? { money: m } : {})');
  });

  it('does not send payout rows to a workflow viewer who cannot decide them', () => {
    expect(workflows).toContain('...(canPayouts ? payouts.map');
    expect(workflows).toContain('...(isRoot ? balance.map');
  });

  it('requires settings.read before returning every setting row', () => {
    expect(api).toContain("case 'settings': {\n        await requirePermission(actor, 'settings.read');");
  });

  it('applies the self-edit rule on both staff surfaces', () => {
    expect(api).toContain("'SELF_EDIT'");
    expect(repo('src/app/api/admin/consoles/[console]/route.ts')).toContain("'SELF_EDIT'");
  });
});
