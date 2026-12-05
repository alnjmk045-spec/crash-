import { redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import { getCurrentUser } from '@/lib/auth';
import { AccountPageShell } from '@/components/account/AccountPageShell';
import { DisplayForm } from '@/components/account/DisplayForm';
import { t, type Lang } from '@/lib/account-settings';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Display' };

export default async function DisplayPage() {
  const lang: Lang = cookies().get('fortress_lang')?.value === 'en' ? 'en' : 'ar';
  const me = await getCurrentUser().catch(() => null);
  if (!me) redirect('/login?next=/account/display');

  return (
    <AccountPageShell
      lang={lang}
      active="display"
      kicker={t(lang, 'العرض', 'Display')}
      title={t(lang, 'إعدادات العرض', 'Display settings')}
      sub={t(lang, 'الحركة وحجم الأزرار على الجهاز ده.', 'Motion and touch target size on this device.')}
    >
      <DisplayForm lang={lang} />
    </AccountPageShell>
  );
}
