import { redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import { getCurrentUser } from '@/lib/auth';
import { AccountPageShell } from '@/components/account/AccountPageShell';
import { LocaleForm } from '@/components/account/LocaleForm';
import { t, type Lang } from '@/lib/account-settings';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Language' };

export default async function LanguagePage() {
  const lang: Lang = cookies().get('fortress_lang')?.value === 'en' ? 'en' : 'ar';
  const me = await getCurrentUser().catch(() => null);
  if (!me) redirect('/login?next=/account/language');

  return (
    <AccountPageShell
      lang={lang}
      active="language"
      kicker={t(lang, 'اللغة', 'Language')}
      title={t(lang, 'لغة الواجهة', 'Interface language')}
      sub={t(lang, 'عربي أو إنجليزي — الاختيار بيتحفظ على حسابك كمان.', 'Arabic or English — the choice is saved to your account too.')}
    >
      <LocaleForm lang={lang} mode="language" />
    </AccountPageShell>
  );
}
