import Link from 'next/link';
import { formatInTimezone, t, type Lang } from '@/lib/account-settings';

export type Posture = {
  twoFactorOn: boolean;
  backupCodes: number;
  activeDevices: number;
  lastSignIn: string | null;
  lastSignInCountry: string | null;
  failedLast24h: number;
  alertsLast30d: number;
  deletionPending: boolean;
};

function deviceLine(ua: string | null) {
  if (!ua) return null;
  const browser = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : /Firefox\//.test(ua) ? 'Firefox' : 'Browser';
  const os = /iPhone|iPad/.test(ua) ? 'iOS' : /Android/.test(ua) ? 'Android' : /Mac OS X/.test(ua) ? 'macOS' : /Windows/.test(ua) ? 'Windows' : /Linux/.test(ua) ? 'Linux' : '';
  return os ? `${browser} · ${os}` : browser;
}

/**
 * The member-facing half of a security report: their own posture, computed from
 * real rows only. A brand-new account shows zeros and the honest "no sign-in
 * yet" line, never a plausible-looking example.
 */
export function SecurityPosture({ lang, timezone, posture }: { lang: Lang; timezone: string; posture: Posture }) {
  const rows: { label: string; value: string; tone?: 'ok' | 'warn' | 'bad' }[] = [
    {
      label: t(lang, 'التحقق بخطوتين', 'Two-factor'),
      value: posture.twoFactorOn
        ? t(lang, `مفعّل · ${posture.backupCodes} كود احتياطي`, `On · ${posture.backupCodes} backup codes`)
        : t(lang, 'مقفول — الحساب محمي بكلمة المرور بس', 'Off — the account is protected by a password only'),
      tone: posture.twoFactorOn ? 'ok' : 'warn'
    },
    {
      label: t(lang, 'الأجهزة النشطة', 'Active devices'),
      value: posture.activeDevices === 0 ? t(lang, 'مفيش جلسات', 'No sessions') : String(posture.activeDevices),
      tone: posture.activeDevices > 3 ? 'warn' : 'ok'
    },
    {
      label: t(lang, 'آخر دخول', 'Last sign-in'),
      value: posture.lastSignIn
        ? `${formatInTimezone(posture.lastSignIn, timezone, lang)}${posture.lastSignInCountry ? ` · ${posture.lastSignInCountry}` : ''}`
        : t(lang, 'مفيش دخول مسجّل', 'No sign-in recorded')
    },
    {
      label: t(lang, 'محاولات فاشلة (24 ساعة)', 'Failed attempts (24h)'),
      value: String(posture.failedLast24h),
      tone: posture.failedLast24h > 5 ? 'bad' : posture.failedLast24h > 0 ? 'warn' : 'ok'
    },
    {
      label: t(lang, 'تنبيهات أمان (30 يوم)', 'Security alerts (30 days)'),
      value: String(posture.alertsLast30d),
      tone: posture.alertsLast30d > 0 ? 'warn' : 'ok'
    }
  ];

  const tone = { ok: 'text-emerald-300', warn: 'text-amber-300', bad: 'text-red-300' } as const;

  return (
    <div className="panel p-5">
      <h2 className="text-sm font-semibold text-gold-200">{t(lang, 'وضع الأمان', 'Security posture')}</h2>
      <dl className="mt-3 space-y-2 text-xs">
        {rows.map((r) => (
          <div key={r.label} className="flex flex-wrap items-baseline justify-between gap-2">
            <dt className="text-white/45">{r.label}</dt>
            <dd className={r.tone ? tone[r.tone] : 'text-white/80'}>{r.value}</dd>
          </div>
        ))}
      </dl>
      {posture.deletionPending ? (
        <p className="mt-3 rounded-lg border border-red-500/25 bg-red-500/5 p-2 text-[11px] text-red-300">
          {t(lang, 'فيه طلب حذف حساب مفتوح.', 'A deletion request is open.')}{' '}
          <Link href="/account/delete" className="underline">
            {t(lang, 'راجعه', 'Review it')}
          </Link>
        </p>
      ) : null}
      {posture.alertsLast30d > 0 ? (
        <p className="mt-2 text-[11px] text-white/40">
          {t(lang, 'التنبيهات ظاهرة في الإشعارات، وآخرها في', 'Alerts appear in your notifications; the latest are on')}{' '}
          <Link href="/account/security/devices" className="text-gold-300 underline">
            {t(lang, 'صفحة الأجهزة', 'the devices page')}
          </Link>
          .
        </p>
      ) : null}
    </div>
  );
}

export { deviceLine };
