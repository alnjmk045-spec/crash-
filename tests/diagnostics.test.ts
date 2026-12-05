import { existsSync, readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';

const repo = (p: string) => readFileSync(join(__dirname, '..', p), 'utf8');

describe('system diagnostics', () => {
  const api = repo('src/app/api/admin/[...path]/route.ts');
  const page = repo('src/app/admin/diagnostics/page.tsx');
  const nav = repo('src/components/admin/nav.ts');

  it('reads the live process and the real database, not remembered values', () => {
    expect(api).toContain("case 'diagnostics'");
    expect(api).toContain('await prisma.$queryRaw`SELECT 1`');
    expect(api).toContain('"_prisma_migrations"');
    expect(api).toContain('process.uptime()');
    expect(api).toContain('process.version');
  });

  it('never echoes a secret, only whether it is set', () => {
    const block = api.slice(api.indexOf("case 'diagnostics'"), api.indexOf("case 'fraud'"));
    expect(block).toContain('cronSecret: Boolean(process.env.CRON_SECRET)');
    // AI and push report through the same readers the features use, and both
    // answer with a boolean: the AI source (database/env/none) and whether VAPID
    // keys exist. Neither returns a key, a URL or a model.
    expect(block).toContain("aiProvider: (await loadAiConfig()).source !== 'none'");
    expect(block).toContain('push: await pushConfigured()');
    // Strip the Boolean() checks: after that, no secret name may survive, so a
    // secret can only ever leave this route as true/false.
    const stripped = block.replace(/Boolean\([^)]*\)/g, 'BOOL');
    for (const secret of ['CRON_SECRET', 'OPENAI_API_KEY', 'ANTHROPIC_API_KEY', 'VAPID_PRIVATE_KEY', 'VAPID_PUBLIC_KEY']) {
      expect(stripped).not.toContain(secret);
    }
  });

  it('requires a permission and degrades instead of failing when a read breaks', () => {
    expect(api).toContain("case 'diagnostics': {\n        await requirePermission(actor, 'settings.read');");
    expect(api).toContain("dbError = e instanceof Error ? e.message.slice(0, 200) : 'DB_UNREACHABLE'");
    expect(api).toContain('migrationsError');
    expect(api).toContain('countsError');
    expect(api).toContain('lastAuditError');
    // A failed read must never be flattened into an empty list or a zero.
    expect(api).not.toContain('.catch(() => [])');
  });

  it('shows a failed probe as a failure, never as a zero', () => {
    expect(page).toContain('لا نعرض صفرًا مكان قراءة فاشلة');
    expect(page).toContain('تعذّرت قراءة جدول الترحيلات');
    expect(page).toContain('تعذّرت قراءة سجل العمليات');
  });

  it('says that "configured" does not mean "working"', () => {
    expect(page).toContain('ولا تعني أن المزوّد يعمل الآن');
    expect(page).toContain('صفحة الصحة');
  });

  it('is reachable from the admin sidebar', () => {
    expect(nav).toContain("href: '/admin/diagnostics'");
    expect(existsSync(join(__dirname, '..', 'src/app/admin/diagnostics/page.tsx'))).toBe(true);
  });
});
