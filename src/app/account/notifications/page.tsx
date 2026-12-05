import { redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import { getCurrentUser } from '@/lib/auth';
import { AccountPageShell } from '@/components/account/AccountPageShell';
import { NotificationsForm } from '@/components/account/NotificationsForm';
import { t, type Lang } from '@/lib/account-settings';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Notifications' };

export default async function NotificationsPage() {
  const lang: Lang = cookies().get('fortress_lang')?.value === 'en' ? 'en' : 'ar';
  const me = await getCurrentUser().catch(() => null);
  if (!me) redirect('/login?next=/account/notifications');

  return (
    <AccountPageShell
      lang={lang}
      active="notifications"
      kicker={t(lang, 'الإشعارات', 'Notifications')}
      title={t(lang, 'الإشعارات', 'Notifications')}
      sub={t(lang, 'اختار إيه اللي يوصلك، وإزاي.', 'Choose what reaches you, and how.')}
    >
      <NotificationsForm lang={lang} />
    </AccountPageShell>
  );
}
