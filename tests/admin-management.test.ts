import { existsSync, readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';

const root = join(__dirname, '..');
const read = (rel: string) => readFileSync(join(root, rel), 'utf8');
const page = (route: string) => join(root, 'src', 'app', 'admin', route, 'page.tsx');

/**
 * Section 6 of the directive: thirty independent admin management pages.
 * The map below is the contract — every item names the page that owns it.
 * Existing pages count; the ones built for this section are listed with their
 * own API route.
 */
const SECTION_SIX: { item: number; name: string; route: string }[] = [
  { item: 1, name: 'User Management', route: 'users' },
  { item: 2, name: 'Staff Management', route: 'staff' },
  { item: 3, name: 'Role Management', route: 'roles' },
  { item: 4, name: 'Permission Center', route: 'permissions' },
  { item: 5, name: 'Game Management', route: 'games' },
  { item: 6, name: 'Video Management', route: 'videos' },
  { item: 7, name: 'Advertisement Management', route: 'campaigns' },
  { item: 8, name: 'Creator Management', route: 'creators' },
  { item: 9, name: 'Reward Management', route: 'rewards' },
  { item: 10, name: 'VIP Management', route: 'vip' },
  { item: 11, name: 'Tournament Management', route: 'contest' },
  { item: 12, name: 'Wallet Management', route: 'wallets' },
  { item: 13, name: 'Withdrawal Management', route: 'withdrawals' },
  { item: 14, name: 'Transaction Management', route: 'transactions' },
  { item: 15, name: 'Support Management', route: 'tickets' },
  { item: 16, name: 'Complaint Management', route: 'complaints' },
  { item: 17, name: 'Report Management', route: 'reports' },
  { item: 18, name: 'Content Moderation', route: 'moderation' },
  { item: 19, name: 'Fraud Management', route: 'fraud' },
  { item: 20, name: 'System Settings', route: 'settings' },
  { item: 21, name: 'API Management', route: 'api' },
  { item: 22, name: 'Integration Center', route: 'integrations' },
  { item: 23, name: 'Database Analytics', route: 'database' },
  { item: 24, name: 'Backup Center', route: 'backup' },
  { item: 25, name: 'Audit Center', route: 'audit' },
  { item: 26, name: 'Maintenance Center', route: 'maintenance' },
  { item: 27, name: 'Notification Management', route: 'notifications' },
  { item: 28, name: 'Campaign Management', route: 'campaigns' },
  { item: 29, name: 'Feature Flags', route: 'flags' },
  { item: 30, name: 'Global Configuration', route: 'config' }
];

/** Pages built in this pass, each with its own permission-gated API route. */
const NEW_PAGES: { page: string; api: string; permission: string }[] = [
  { page: 'creators', api: 'creators', permission: 'creators.read' },
  { page: 'rewards', api: 'rewards', permission: 'settings.read' },
  { page: 'complaints', api: 'complaints', permission: 'support.read' },
  { page: 'moderation', api: 'moderation', permission: 'videos.read' },
  { page: 'api', api: 'api', permission: 'settings.read' },
  { page: 'database', api: 'database', permission: 'audit.read' },
  { page: 'notifications', api: 'notification-stats', permission: 'settings.read' },
  { page: 'config', api: 'config', permission: 'settings.read' }
];

describe('section six management pages', () => {
  it('has a page for all thirty items of the directive', () => {
    expect(SECTION_SIX).toHaveLength(30);
    const missing = SECTION_SIX.filter((s) => !existsSync(page(s.route))).map((s) => `${s.item}. ${s.name} → /admin/${s.route}`);
    expect(missing).toEqual([]);
  });

  it('does not hand two directive items the same page by accident', () => {
    // Advertisement and Campaign management share the campaigns console on
    // purpose: one page manages both, so the item list is the source of truth.
    const routes = SECTION_SIX.map((s) => s.route);
    const duplicated = routes.filter((r, i) => routes.indexOf(r) !== i);
    expect(duplicated).toEqual(['campaigns']);
  });

  it('gates every new API route by staff login and a named permission', () => {
    for (const spec of NEW_PAGES) {
      const source = read(`src/app/api/admin/${spec.api}/route.ts`);
      expect(source).toContain('requireStaff');
      expect(source).toContain(`requirePermission(actor, '${spec.permission}')`);
      expect(source).toContain('handleError');
    }
  });

  it('gives every new page a real endpoint and an empty state', () => {
    for (const spec of NEW_PAGES) {
      const source = read(`src/app/admin/${spec.page}/page.tsx`);
      const endpoint = spec.page === 'notifications' ? '/api/admin/notification-stats' : `/api/admin/${spec.api}`;
      expect(source).toContain(endpoint);
      expect(source).toMatch(/State|empty=/);
    }
  });

  it('never invents data in the new surfaces', () => {
    const files = [
      ...NEW_PAGES.map((s) => `src/app/admin/${s.page}/page.tsx`),
      ...NEW_PAGES.map((s) => `src/app/api/admin/${s.api}/route.ts`)
    ];
    for (const file of files) {
      const source = read(file);
      expect(source.includes('Math.random')).toBe(false);
      expect(source.includes('faker')).toBe(false);
      expect(source.toLowerCase().includes('lorem')).toBe(false);
      expect(source.includes('mockData')).toBe(false);
    }
  });

  it('keeps currencies apart in the creator money figures', () => {
    const source = read('src/app/api/admin/creators/route.ts');
    expect(source).toContain("by: ['userId', 'status', 'currency']");
    expect(source).toContain('money: m');
  });

  it('defines the complaint window in one place', () => {
    const source = read('src/app/api/admin/complaints/route.ts');
    expect(source).toContain('const SLA_HOURS = 24');
    expect(source).toContain("if (ageHours >= SLA_HOURS && !waitingOnUser)");
  });

  it('audits every write it performs', () => {
    for (const file of [
      'src/app/api/admin/creators/route.ts',
      'src/app/api/admin/complaints/route.ts',
      'src/app/api/admin/moderation/route.ts',
      'src/app/api/admin/config/route.ts'
    ]) {
      expect(read(file)).toContain('audit({');
    }
  });

  it('reuses the existing video moderation endpoint instead of a second one', () => {
    const page = read('src/app/admin/moderation/page.tsx');
    expect(page).toContain("api('/api/admin/videos'");
    expect(read('src/app/api/admin/moderation/route.ts')).not.toContain("case 'PUBLISHED'");
  });

  it('validates configuration keys and caps the value size', () => {
    const source = read('src/app/api/admin/config/route.ts');
    expect(source).toContain('^[A-Za-z][A-Za-z0-9_.]{1,49}$');
    expect(source).toContain('8000');
  });

  it('points every sidebar link at a page that exists', () => {
    const nav = read('src/components/admin/nav.ts');
    const hrefs = [...nav.matchAll(/href: '([^']+)'/g)].map((m) => m[1]).filter((h) => h.startsWith('/admin'));
    const dynamicConsole = existsSync(join(root, 'src', 'app', 'admin', 'command', 'consoles', '[console]', 'page.tsx'));
    const broken = hrefs.filter((href) => {
      // The console routes are one dynamic page; its key is validated in the page.
      if (href.startsWith('/admin/command/consoles/')) return !dynamicConsole;
      const rel = href.replace('/admin', '').replace(/^\//, '');
      const base = rel === '' ? join(root, 'src', 'app', 'admin', 'page.tsx') : join(root, 'src', 'app', 'admin', rel, 'page.tsx');
      return !existsSync(base);
    });
    expect(broken).toEqual([]);
  });

  it('has the section nine pages that read existing models', () => {
    // Status is /admin/health and Knowledge is /admin/help on main; neither is
    // rebuilt here, so only the three that had nothing are new.
    for (const route of ['legends', 'media', 'workflows', 'cms', 'design', 'translations', 'experiments', 'intelligence']) {
      expect(existsSync(join(root, 'src', 'app', 'admin', route, 'page.tsx'))).toBe(true);
      expect(existsSync(join(root, 'src', 'app', 'api', 'admin', route, 'route.ts'))).toBe(true);
    }
  });

  it('states the consequence of every approval in the workflow inbox', () => {
    const source = read('src/app/api/admin/workflows/route.ts');
    expect(source).toContain('consequence');
    expect(source).toContain('لو اتوافق');
    // Every approval type that exists today must be in the queue.
    for (const model of ['balanceRequest', 'payout', 'verificationRequest', 'campaign', 'video']) {
      expect(source).toContain(`prisma.${model}.findMany`);
    }
  });

  it('does not rebuild a page main already has', () => {
    // /admin/fraud, /admin/health and /admin/help exist on main. Re-creating
    // them here would be a second implementation of the same console.
    for (const route of ['fraud', 'health', 'help']) {
      expect(read(`src/app/admin/${route}/page.tsx`).length).toBeGreaterThan(200);
    }
    expect(existsSync(join(root, 'src', 'app', 'admin', 'status', 'page.tsx'))).toBe(false);
  });

  it('stores CMS blocks and design tokens without a new table', () => {
    const cms = read('src/lib/cms.ts');
    expect(cms).toContain("CONTENT_KEY = 'cms.blocks'");
    expect(cms).toContain('prisma.setting.findUnique');
    const design = read('src/lib/design.ts');
    expect(design).toContain("DESIGN_KEY = 'design.tokens'");
    // A bad colour must never reach the layout.
    expect(design).toContain('isHex');
    expect(design).toContain('sanitizeTokens');
    expect(read('src/app/api/admin/design/route.ts')).toContain('sanitizeTokens(body.tokens ?? body)');
  });

  it('refuses CMS keys that are not real blocks', () => {
    const route = read('src/app/api/admin/cms/route.ts');
    expect(route).toContain('UNKNOWN_BLOCK');
    expect(route).toContain('allowed.has(b.key)');
  });

  it('adds live probes to the existing health page instead of a second status page', () => {
    const route = read('src/app/api/admin/[...path]/route.ts');
    expect(route).toContain('SELECT 1');
    expect(route).toContain('probes');
    expect(route).toContain('storageConfigured()');
    expect(route).toContain('emailConfigured()');
    expect(read('src/app/admin/health/page.tsx')).toContain('data.probes');
    expect(existsSync(join(root, 'src', 'app', 'admin', 'status'))).toBe(false);
  });

  it('keeps translator overrides from blanking a string', () => {
    const lib = read('src/lib/translations.ts');
    expect(lib).toContain('getTranslations');
    // Overrides win only when non-empty; the dictionary is the fallback.
    expect(lib).toContain('value.length > 0');
    expect(read('src/app/api/admin/translations/route.ts')).toContain('UNKNOWN_KEY');
  });

  it('assigns experiment variants deterministically and records exposure once', () => {
    const lib = read('src/lib/experiments.ts');
    expect(lib).toContain('bucketFor');
    expect(lib).toContain('upsert');
    expect(lib).toContain('pickVariant');
    const route = read('src/app/api/admin/experiments/route.ts');
    expect(route).toContain('BAD_SPLIT');
    expect(route).toContain('مجموع النسب لازم يكون 100');
  });

  it('states the rule behind every intelligence insight', () => {
    const route = read('src/app/api/admin/intelligence/route.ts');
    expect(route).toContain('rule:');
    expect(route).toContain('لو ');
    // No model call, no scoring black box: the rules are arithmetic on counts.
    expect(route.includes('openai')).toBe(false);
    expect(route.includes('Math.random')).toBe(false);
  });

  it('never offers to delete an achievement', () => {
    expect(read('src/app/api/admin/legends/route.ts')).not.toContain('achievement.delete');
    expect(read('src/app/admin/legends/page.tsx')).not.toContain('حذف الوسام');
  });

  it('shows a permission answer instead of a dead control', () => {
    // Pages that can act must ask the API whether the viewer holds the write
    // permission, so a read-only viewer sees an explanation, not a button.
    expect(read('src/app/admin/creators/page.tsx')).toContain('data.canManage');
    expect(read('src/app/admin/complaints/page.tsx')).toContain('data?.canReply');
    expect(read('src/app/admin/moderation/page.tsx')).toContain('data.canModerateVideos');
    expect(read('src/app/admin/notifications/page.tsx')).toContain('data.canSend');
    expect(read('src/app/admin/config/page.tsx')).toContain('data.canWrite');
  });
});
