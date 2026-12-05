import { redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { AccountPageShell } from '@/components/account/AccountPageShell';
import { SessionsPanel } from '@/components/account/SessionsPanel';
import { resolveTimezone, t, type Lang } from '@/lib/account-settings';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Devices' };

export default async function DevicesPage() {
  const lang: Lang = cookies().get('fortress_lang')?.value === 'en' ? 'en' : 'ar';
  const me = await getCurrentUser().catch(() => null);
  if (!me) redirect('/login?next=/account/security/devices');
  const profile = await prisma.profile.findUnique({ where: { userId: me.id }, select: { timezone: true } });

  return (
    <AccountPageShell
      lang={lang}
      active="security"
      kicker={t(lang, 'الأمان', 'Security')}
      title={t(lang, 'الأجهزة النشطة', 'Active devices')}
      sub={t(lang, 'كل جهاز داخل على حسابك دلوقتي، مع إمكانية قطعه.', 'Every device signed in to your account right now, each one revocable.')}
    >
      <SessionsPanel lang={lang} timezone={resolveTimezone(profile?.timezone)} mode="devices" />
    </AccountPageShell>
  );
}
