import { redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { AccountPageShell } from '@/components/account/AccountPageShell';
import { SessionsPanel } from '@/components/account/SessionsPanel';
import { resolveTimezone, t, type Lang } from '@/lib/account-settings';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Sessions' };

export default async function SessionsPage() {
  const lang: Lang = cookies().get('fortress_lang')?.value === 'en' ? 'en' : 'ar';
  const me = await getCurrentUser().catch(() => null);
  if (!me) redirect('/login?next=/account/security/sessions');
  const profile = await prisma.profile.findUnique({ where: { userId: me.id }, select: { timezone: true } });

  return (
    <AccountPageShell
      lang={lang}
      active="security"
      kicker={t(lang, 'الأمان', 'Security')}
      title={t(lang, 'جلسات الدخول', 'Sign-in sessions')}
      sub={t(lang, 'اقطع أي جلسة مش عارفها، أو كل الجلسات التانية مرة واحدة.', 'Cut off any session you do not recognise, or all the others at once.')}
    >
      <SessionsPanel lang={lang} timezone={resolveTimezone(profile?.timezone)} mode="sessions" />
    </AccountPageShell>
  );
}
