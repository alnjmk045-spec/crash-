import { redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import { getCurrentUser } from '@/lib/auth';
import { AccountPageShell } from '@/components/account/AccountPageShell';
import { LocaleForm } from '@/components/account/LocaleForm';
import { t, type Lang } from '@/lib/account-settings';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Time zone' };

export default async function TimezonePage() {
  const lang: Lang = cookies().get('fortress_lang')?.value === 'en' ? 'en' : 'ar';
  const me = await getCurrentUser().catch(() => null);
  if (!me) redirect('/login?next=/account/timezone');

  return (
    <AccountPageShell
      lang={lang}
      active="timezone"
      kicker={t(lang, 'المنطقة الزمنية', 'Time zone')}
      title={t(lang, 'المنطقة الزمنية', 'Time zone')}
      sub={t(lang, 'كل التواريخ في صفحات حسابك بتتعرض بالمنطقة دي.', 'Every timestamp on your account pages uses this zone.')}
    >
      <LocaleForm lang={lang} mode="timezone" />
    </AccountPageShell>
  );
}
