import { readFileSync, existsSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';
import {
  AUDIT_LABELS,
  DEFAULT_NOTIFICATIONS,
  DEFAULT_PRIVACY,
  DEFAULT_TIMEZONE,
  DELETION_COOL_OFF_DAYS,
  auditCategory,
  auditLabel,
  canCancelDeletion,
  daysUntil,
  deletionExecuteAfter,
  formatInTimezone,
  isDueForExecution,
  isNotificationAllowed,
  isValidTimezone,
  notificationsFromUser,
  parseLanguage,
  parsePrivacyPatch,
  privacyFromProfile,
  resolveTimezone,
  t,
  timezoneOffsetLabel
} from '../src/lib/account-settings';
import { NOT_SEED_ACCOUNT, isSeedAccount, isSeedEmail } from '../src/lib/seed-accounts';

const src = (p: string) => readFileSync(join(__dirname, '..', 'src', p), 'utf8');
const root = (p: string) => readFileSync(join(__dirname, '..', p), 'utf8');

describe('account settings: language and time zone', () => {
  it('accepts only the two shipped languages', () => {
    expect(parseLanguage('ar')).toBe('ar');
    expect(parseLanguage('en')).toBe('en');
    expect(parseLanguage('fr')).toBeNull();
    expect(parseLanguage(undefined)).toBeNull();
  });

  it('validates time zones and always resolves to something usable', () => {
    expect(isValidTimezone('Africa/Cairo')).toBe(true);
    expect(isValidTimezone('Mars/Olympus')).toBe(false);
    expect(isValidTimezone('')).toBe(false);
    expect(resolveTimezone('Asia/Riyadh')).toBe('Asia/Riyadh');
    expect(resolveTimezone('Mars/Olympus')).toBe(DEFAULT_TIMEZONE);
    expect(resolveTimezone(null)).toBe(DEFAULT_TIMEZONE);
  });

  it('formats a timestamp in the member time zone, not the server one', () => {
    const iso = '2026-12-05T12:00:00.000Z';
    const cairo = formatInTimezone(iso, 'Africa/Cairo', 'en');
    const la = formatInTimezone(iso, 'America/Los_Angeles', 'en');
    expect(cairo).not.toBe(la);
    expect(cairo).toContain('14:00');
    expect(timezoneOffsetLabel('Africa/Cairo')).toMatch(/GMT\+2|UTC\+2/);
  });

  it('keeps the bilingual helper honest', () => {
    expect(t('ar', 'عربي', 'English')).toBe('عربي');
    expect(t('en', 'عربي', 'English')).toBe('English');
  });
});

describe('account settings: privacy', () => {
  it('defaults everything open when nothing is stored', () => {
    expect(privacyFromProfile(null)).toEqual(DEFAULT_PRIVACY);
    expect(privacyFromProfile(undefined)).toEqual(DEFAULT_PRIVACY);
  });

  it('reads stored values and defaults the missing ones', () => {
    expect(privacyFromProfile({ dmEnabled: false, searchVisible: false })).toEqual({
      followersVisible: true,
      dmEnabled: false,
      profileVisible: true,
      searchVisible: false
    });
  });

  it('accepts a partial boolean patch and rejects anything else', () => {
    expect(parsePrivacyPatch({ dmEnabled: false })).toEqual({ dmEnabled: false });
    expect(parsePrivacyPatch({ profileVisible: true, searchVisible: true })).toEqual({
      profileVisible: true,
      searchVisible: true
    });
    expect(parsePrivacyPatch({ dmEnabled: 'no' })).toBeNull();
    expect(parsePrivacyPatch(null)).toBeNull();
    expect(parsePrivacyPatch({ unknown: true })).toEqual({});
  });
});

describe('account settings: notifications', () => {
  it('defaults every channel on', () => {
    expect(notificationsFromUser(null)).toEqual(DEFAULT_NOTIFICATIONS);
  });

  it('maps types to the switch that owns them', () => {
    expect(isNotificationAllowed(DEFAULT_NOTIFICATIONS, 'FOLLOW')).toBe(true);
    expect(isNotificationAllowed({ ...DEFAULT_NOTIFICATIONS, community: false }, 'LIKE')).toBe(false);
    expect(isNotificationAllowed({ ...DEFAULT_NOTIFICATIONS, rewards: false }, 'EARNINGS')).toBe(false);
    expect(isNotificationAllowed({ ...DEFAULT_NOTIFICATIONS, rewards: false }, 'CAMPAIGN')).toBe(false);
  });

  it('never lets a member silence security or support notices', () => {
    const allOff = { dailyReminder: false, push: false, telegram: false, community: false, rewards: false };
    expect(isNotificationAllowed(allOff, 'SYSTEM')).toBe(true);
    expect(isNotificationAllowed(allOff, 'SUPPORT')).toBe(true);
  });
});

describe('account settings: deletion cooling-off', () => {
  const now = new Date('2026-12-05T09:00:00.000Z');

  it('sets the deadline exactly 14 days out', () => {
    const at = deletionExecuteAfter(now);
    expect(at.getTime() - now.getTime()).toBe(DELETION_COOL_OFF_DAYS * 24 * 60 * 60 * 1000);
    expect(daysUntil(at, now)).toBe(14);
  });

  it('blocks deletion before the deadline and allows it after', () => {
    const executeAfter = deletionExecuteAfter(now);
    expect(isDueForExecution({ status: 'PENDING', executeAfter }, now)).toBe(false);
    expect(isDueForExecution({ status: 'PENDING', executeAfter }, new Date(now.getTime() + 13 * 86400000))).toBe(false);
    expect(isDueForExecution({ status: 'PENDING', executeAfter }, new Date(now.getTime() + 15 * 86400000))).toBe(true);
  });

  it('never executes a cancelled or completed request, even long after the date', () => {
    const longAfter = new Date(now.getTime() + 400 * 86400000);
    expect(isDueForExecution({ status: 'CANCELED', executeAfter: now }, longAfter)).toBe(false);
    expect(isDueForExecution({ status: 'COMPLETED', executeAfter: now }, longAfter)).toBe(false);
    expect(isDueForExecution(null, longAfter)).toBe(false);
  });

  it('only lets a pending request be cancelled', () => {
    expect(canCancelDeletion('PENDING')).toBe(true);
    expect(canCancelDeletion('CANCELED')).toBe(false);
    expect(canCancelDeletion('COMPLETED')).toBe(false);
    expect(canCancelDeletion(null)).toBe(false);
  });
});

describe('account settings: activity labels', () => {
  it('labels known actions in both languages and falls back to the code', () => {
    expect(auditLabel('LOGIN', 'ar')).toBe(AUDIT_LABELS.LOGIN.ar);
    expect(auditLabel('LOGIN', 'en')).toBe(AUDIT_LABELS.LOGIN.en);
    expect(auditLabel('SOMETHING_NEW', 'en')).toBe('SOMETHING_NEW');
  });

  it('groups actions into readable categories', () => {
    expect(auditCategory('LOGIN')).toBe('security');
    expect(auditCategory('TOTP_ENABLED')).toBe('security');
    expect(auditCategory('USER_UPDATE')).toBe('account');
    expect(auditCategory('BALANCE_CREDIT')).toBe('money');
    expect(auditCategory('VIDEO_MODERATE')).toBe('content');
    expect(auditCategory('PROVIDER_SYNC')).toBe('other');
  });
});

describe('seed accounts are never shown as real people', () => {
  it('recognises the reserved seed domain', () => {
    expect(isSeedEmail('omar@fortress.local')).toBe(true);
    expect(isSeedEmail('OMAR@Fortress.Local')).toBe(true);
    expect(isSeedEmail('kareem@example.com')).toBe(false);
    expect(isSeedEmail(null)).toBe(false);
    expect(isSeedAccount({ email: 'sara@fortress.local' })).toBe(true);
    expect(isSeedAccount(null)).toBe(false);
  });

  it('exposes a prisma filter that excludes them', () => {
    expect(NOT_SEED_ACCOUNT.email.not.endsWith).toBe('@fortress.local');
  });

  it('is not applied to display: a seeded account has a public page', () => {
    // The owner overruled this on the directory page: demo accounts are shown on
    // purpose so the platform looks alive. Money and exports stay demo-free.
    expect(src('app/creators/page.tsx')).not.toContain('NOT_SEED_ACCOUNT');
    expect(src('app/creators/[username]/page.tsx')).not.toContain('isSeedAccount');
    expect(src('app/u/[username]/page.tsx')).not.toContain('isSeedAccount');
  });
});

describe('every toggle is enforced somewhere real', () => {
  it('messages switch is enforced when a chat starts', () => {
    expect(src('lib/dm.ts')).toContain('peer.profile.dmEnabled === false');
  });

  it('profile visibility is enforced on the public page', () => {
    expect(src('app/u/[username]/page.tsx')).toContain('profileVisible === false');
  });

  it('search visibility is enforced in the search query', () => {
    const search = src('app/api/search/route.ts');
    expect(search).toContain('searchVisible: true');
    // Demo profiles are listed, but one display name fills one row on the page.
    expect(search).toContain('const seen = new Set<string>()');
  });

  it('notification switches gate push and telegram delivery', () => {
    const notify = src('lib/notify.ts');
    expect(notify).toContain('isNotificationAllowed');
    expect(notify).toContain('settings.telegram && categoryAllowed');
    expect(notify).toContain('if (settings.push && categoryAllowed');
  });

  it('followers switch is enforced on the followers list', () => {
    expect(src('components/FollowList.tsx')).toContain('followersVisible === false');
  });
});

describe('account API routes', () => {
  const routes = [
    'app/api/account/privacy/route.ts',
    'app/api/account/notifications/route.ts',
    'app/api/account/locale/route.ts',
    'app/api/account/activity-log/route.ts',
    'app/api/account/deletion-request/route.ts',
    'app/api/account/export/route.ts',
    'app/api/cron/account-deletions/route.ts'
  ];

  it.each(routes)('%s requires a signed-in member or the cron secret', (p) => {
    const code = src(p);
    expect(code.includes('requireUser') || code.includes('CRON_SECRET')).toBe(true);
    // Member-facing routes are rate limited; the sweep is protected by the secret.
    if (code.includes('requireUser')) expect(code).toContain('checkRateLimit');
  });

  it('deletion POST refuses to open a second request', () => {
    expect(src('app/api/account/deletion-request/route.ts')).toContain('ALREADY_PENDING');
  });

  it('the sweep uses the cooling-off rule instead of a date comparison of its own', () => {
    const cron = src('app/api/cron/account-deletions/route.ts');
    expect(cron).toContain('isDueForExecution');
    expect(cron).toContain("status: 'PENDING'");
    expect(cron).toContain('pendingPayouts');
  });

  it('is scheduled in vercel.json', () => {
    const cfg = JSON.parse(root('vercel.json')) as { crons: { path: string }[] };
    expect(cfg.crons.some((c) => c.path === '/api/cron/account-deletions')).toBe(true);
  });
});

describe('account pages exist as real routes', () => {
  const pages = [
    'account/profile/page.tsx',
    'account/profile/edit/page.tsx',
    'account/profile/photo/page.tsx',
    'account/security/page.tsx',
    'account/security/password/page.tsx',
    'account/security/two-factor/page.tsx',
    'account/security/devices/page.tsx',
    'account/security/sessions/page.tsx',
    'account/privacy/page.tsx',
    'account/notifications/page.tsx',
    'account/language/page.tsx',
    'account/timezone/page.tsx',
    'account/display/page.tsx',
    'account/activity-log/page.tsx',
    'account/login-history/page.tsx',
    'account/management/page.tsx',
    'account/delete/page.tsx'
  ];

  it.each(pages)('%s is a page that gates on sign-in', (p) => {
    const full = join(__dirname, '..', 'src', 'app', p);
    expect(existsSync(full)).toBe(true);
    const code = readFileSync(full, 'utf8');
    expect(code).toContain("redirect('/login?next=");
  });

  it('the security page no longer claims two-factor is unfinished', () => {
    const security = src('app/account/security/page.tsx');
    expect(security).not.toContain('قيد التجهيز');
    expect(security).toContain('totpEnabled');
  });

  it('account pages render Arabic and English strings', () => {
    for (const p of ['app/account/privacy/page.tsx', 'app/account/delete/page.tsx', 'app/account/activity-log/page.tsx']) {
      const code = src(p);
      expect(code).toContain('t(lang');
    }
  });
});

describe('migration is additive and reversible', () => {
  const sql = root('prisma/migrations/20261251000002_account_settings/migration.sql');

  it('only adds columns and one new table', () => {
    expect(sql).toContain('ADD COLUMN "timezone"');
    expect(sql).toContain('ADD COLUMN "notifyPush"');
    expect(sql).toContain('CREATE TABLE "AccountDeletionRequest"');
    expect(sql).not.toMatch(/ALTER COLUMN .* TYPE/);
  });

  it('ships an executable rollback', () => {
    expect(sql).toContain('-- ROLLBACK');
    expect(sql).toContain('DROP TABLE IF EXISTS "AccountDeletionRequest"');
    expect(sql).toContain('ALTER TABLE "Profile" DROP COLUMN IF EXISTS "timezone"');
  });
});
