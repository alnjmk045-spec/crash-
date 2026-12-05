import { redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import { getCurrentUser } from '@/lib/auth';
import { AccountPageShell } from '@/components/account/AccountPageShell';
import { ChangePasswordCard } from '@/components/ChangePasswordCard';
import { t, type Lang } from '@/lib/account-settings';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Change password' };

export default async function PasswordPage() {
  const lang: Lang = cookies().get('fortress_lang')?.value === 'en' ? 'en' : 'ar';
  const me = await getCurrentUser().catch(() => null);
  if (!me) redirect('/login?next=/account/security/password');

  return (
    <AccountPageShell
      lang={lang}
      active="security"
      kicker={t(lang, 'الأمان', 'Security')}
      title={t(lang, 'كلمة المرور', 'Password')}
      sub={t(lang, 'غيّر كلمة المرور دوريًا، ومتشاركهاش مع حد.', 'Rotate your password regularly and never share it.')}
    >
      <ChangePasswordCard />
      <div className="panel p-5 text-xs leading-relaxed text-white/45">
        <p>
          {t(
            lang,
            'كلمات المرور محفوظة بتشفير bcrypt ومش بتتخزن كنص. بعد التغيير الجلسات التانية بتفضل شغالة — تقدر تقطعها من صفحة الجلسات.',
            'Passwords are stored with bcrypt and never in plain text. Other sessions stay signed in after a change — cut them off from the sessions page.'
          )}
        </p>
      </div>
    </AccountPageShell>
  );
}
