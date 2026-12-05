import { redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { AccountPageShell } from '@/components/account/AccountPageShell';
import { Empty } from '@/components/community/Empty';
import { formatInTimezone, resolveTimezone, t, type Lang } from '@/lib/account-settings';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Login history' };

function device(ua: string | null) {
  if (!ua) return null;
  const browser = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : /Firefox\//.test(ua) ? 'Firefox' : 'Browser';
  const os = /iPhone|iPad/.test(ua) ? 'iOS' : /Android/.test(ua) ? 'Android' : /Mac OS X/.test(ua) ? 'macOS' : /Windows/.test(ua) ? 'Windows' : /Linux/.test(ua) ? 'Linux' : '';
  return os ? `${browser} · ${os}` : browser;
}

export default async function LoginHistoryPage() {
  const lang: Lang = cookies().get('fortress_lang')?.value === 'en' ? 'en' : 'ar';
  const me = await getCurrentUser().catch(() => null);
  if (!me) redirect('/login?next=/account/login-history');

  const [profile, events] = await Promise.all([
    prisma.profile.findUnique({ where: { userId: me.id }, select: { timezone: true } }),
    prisma.loginEvent.findMany({
      where: { userId: me.id },
      orderBy: { createdAt: 'desc' },
      take: 60,
      select: { id: true, ok: true, userAgent: true, ipMasked: true, country: true, createdAt: true }
    })
  ]);
  const timezone = resolveTimezone(profile?.timezone);

  return (
    <AccountPageShell
      lang={lang}
      active="login-history"
      kicker={t(lang, 'سجل الدخول', 'Login history')}
      title={t(lang, 'محاولات الدخول', 'Sign-in attempts')}
      sub={t(lang, 'كل محاولة دخول على حسابك، ناجحة أو فاشلة.', 'Every sign-in attempt on your account, successful or failed.')}
    >
      {events.length === 0 ? (
        <Empty
          title={t(lang, 'مفيش محاولات دخول مسجّلة لسه.', 'No sign-in attempts recorded yet.')}
          hint={t(lang, 'أول ما تدخل من جهاز جديد، المحاولة هتظهر هنا.', 'The first sign-in from a new device will appear here.')}
        />
      ) : (
        <ul className="panel divide-y divide-white/[0.07] p-2">
          {events.map((e) => (
            <li key={e.id} className="flex flex-wrap items-center gap-2 px-3 py-2.5 text-xs">
              <span className={e.ok ? 'text-emerald-300' : 'text-red-300'}>
                {e.ok ? t(lang, 'ناجحة', 'Success') : t(lang, 'فاشلة', 'Failed')}
              </span>
              <span className="text-white/70">{device(e.userAgent) || t(lang, 'جهاز غير معروف', 'Unknown device')}</span>
              {e.country ? <span className="text-white/40">· {e.country}</span> : null}
              {e.ipMasked ? (
                <span className="font-mono text-white/30" dir="ltr">
                  · {e.ipMasked}
                </span>
              ) : null}
              <span className="ms-auto text-white/35">{formatInTimezone(e.createdAt, timezone, lang)}</span>
            </li>
          ))}
        </ul>
      )}
    </AccountPageShell>
  );
}
