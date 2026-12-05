import Link from 'next/link';
import { redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { AccountPageShell } from '@/components/account/AccountPageShell';
import { SessionsPanel } from '@/components/account/SessionsPanel';
import { SecurityPosture } from '@/components/account/SecurityPosture';
import { formatInTimezone, resolveTimezone, t, type Lang } from '@/lib/account-settings';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Security' };

export default async function AccountSecurityPage() {
  const lang: Lang = cookies().get('fortress_lang')?.value === 'en' ? 'en' : 'ar';
  const me = await getCurrentUser().catch(() => null);
  if (!me) redirect('/login?next=/account/security');

  const profile = await prisma.profile.findUnique({ where: { userId: me.id }, select: { timezone: true } });
  const timezone = resolveTimezone(profile?.timezone);
  const backupCodes = me.totpBackupHashes?.length ?? 0;

  const dayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const monthAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const [activeDevices, lastEvent, failedLast24h, alertsLast30d, deletion] = await Promise.all([
    prisma.loginSession.count({ where: { userId: me.id, revokedAt: null } }).catch(() => 0),
    prisma.loginEvent
      .findFirst({ where: { userId: me.id, ok: true }, orderBy: { createdAt: 'desc' }, select: { country: true, createdAt: true } })
      .catch(() => null),
    prisma.loginEvent.count({ where: { userId: me.id, ok: false, createdAt: { gte: dayAgo } } }).catch(() => 0),
    prisma.notification
      .count({ where: { userId: me.id, type: 'SYSTEM', link: '/account/security/devices', createdAt: { gte: monthAgo } } })
      .catch(() => 0),
    prisma.accountDeletionRequest.findUnique({ where: { userId: me.id }, select: { status: true } }).catch(() => null)
  ]);

  const cards = [
    { href: '/account/security/password', title: t(lang, 'كلمة المرور', 'Password'), value: t(lang, 'تغيير كلمة المرور', 'Change your password'), icon: '🔑' },
    {
      href: '/account/security/two-factor',
      title: t(lang, 'التحقق بخطوتين', 'Two-factor authentication'),
      value: me.totpEnabled
        ? t(lang, `مفعّل · ${backupCodes} كود احتياطي متبقي`, `On · ${backupCodes} backup codes left`)
        : t(lang, 'مقفول دلوقتي', 'Off right now'),
      icon: '🛡️'
    },
    { href: '/account/security/devices', title: t(lang, 'الأجهزة', 'Devices'), value: t(lang, 'شوف الأجهزة اللي داخلة على حسابك', 'See the devices signed in to your account'), icon: '💻' },
    { href: '/account/security/sessions', title: t(lang, 'الجلسات', 'Sessions'), value: t(lang, 'اقطع أي جلسة مش عارفها', 'Cut off any session you do not recognise'), icon: '🌐' },
    { href: '/account/login-history', title: t(lang, 'سجل الدخول', 'Login history'), value: t(lang, 'كل محاولات الدخول الناجحة والفاشلة', 'Every successful and failed sign-in attempt'), icon: '🕘' }
  ];

  return (
    <AccountPageShell
      lang={lang}
      active="security"
      kicker={t(lang, 'الأمان', 'Security')}
      title={t(lang, 'الأمان والأجهزة', 'Security and devices')}
      sub={t(lang, 'راجع جلسات الدخول، واقطع أي جهاز مش عارفه.', 'Review your sign-in sessions and cut off any device you do not recognise.')}
    >
      <div className="grid gap-2 sm:grid-cols-2">
        {cards.map((c) => (
          <Link key={c.href} href={c.href} className="panel flex items-center gap-3 p-4 hover:border-gold-500/40">
            <span className="text-xl" aria-hidden="true">{c.icon}</span>
            <span className="min-w-0">
              <span className="block text-sm font-semibold text-white/90">{c.title}</span>
              <span className="mt-0.5 block text-[11px] text-white/45">{c.value}</span>
            </span>
            <span className="ms-auto text-white/25" aria-hidden="true">→</span>
          </Link>
        ))}
      </div>

      <SecurityPosture
        lang={lang}
        timezone={timezone}
        posture={{
          twoFactorOn: me.totpEnabled,
          backupCodes,
          activeDevices,
          lastSignIn: me.lastLoginAt ? me.lastLoginAt.toISOString() : lastEvent ? lastEvent.createdAt.toISOString() : null,
          lastSignInCountry: lastEvent?.country ?? null,
          failedLast24h,
          alertsLast30d,
          deletionPending: deletion?.status === 'PENDING'
        }}
      />

      <div className="panel p-5">
        <h2 className="text-sm font-semibold text-gold-200">{t(lang, 'حالة الحساب', 'Account status')}</h2>
        <dl className="mt-3 space-y-2 text-xs text-white/60">
          <div className="flex justify-between gap-4">
            <dt>{t(lang, 'آخر دخول', 'Last sign-in')}</dt>
            <dd>{me.lastLoginAt ? formatInTimezone(me.lastLoginAt, timezone, lang) : t(lang, 'مفيش', 'None')}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt>{t(lang, 'البريد موثّق', 'Email verified')}</dt>
            <dd>{me.emailVerified ? t(lang, 'أيوه', 'Yes') : t(lang, 'لسه', 'Not yet')}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt>{t(lang, 'التحقق بخطوتين', 'Two-factor')}</dt>
            <dd>
              {me.totpEnabled
                ? t(lang, `مفعّل (${backupCodes} كود احتياطي)`, `On (${backupCodes} backup codes)`)
                : t(lang, 'مقفول', 'Off')}
            </dd>
          </div>
        </dl>
      </div>

      <SessionsPanel lang={lang} timezone={timezone} mode="full" />
    </AccountPageShell>
  );
}
