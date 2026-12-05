import { redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { AccountPageShell } from '@/components/account/AccountPageShell';
import { DeletionForm } from '@/components/account/DeletionForm';
import { resolveTimezone, t, type Lang } from '@/lib/account-settings';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Delete account' };

export default async function DeleteAccountPage() {
  const lang: Lang = cookies().get('fortress_lang')?.value === 'en' ? 'en' : 'ar';
  const me = await getCurrentUser().catch(() => null);
  if (!me) redirect('/login?next=/account/delete');

  const profile = await prisma.profile.findUnique({ where: { userId: me.id }, select: { timezone: true } });

  return (
    <AccountPageShell
      lang={lang}
      active="delete"
      kicker={t(lang, 'حذف الحساب', 'Delete account')}
      title={t(lang, 'إغلاق حسابك', 'Close your account')}
      sub={t(lang, 'فترة سماح 14 يوم، وإلغاء في أي وقت قبل التنفيذ.', 'A 14-day cooling-off, cancellable at any time before it runs.')}
    >
      <DeletionForm lang={lang} timezone={resolveTimezone(profile?.timezone)} />
    </AccountPageShell>
  );
}
