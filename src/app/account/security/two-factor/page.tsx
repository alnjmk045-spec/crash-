import { redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import { getCurrentUser } from '@/lib/auth';
import { AccountPageShell } from '@/components/account/AccountPageShell';
import { TwoFactorCard } from '@/components/TwoFactorCard';
import { t, type Lang } from '@/lib/account-settings';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Two-factor authentication' };

export default async function TwoFactorPage() {
  const lang: Lang = cookies().get('fortress_lang')?.value === 'en' ? 'en' : 'ar';
  const me = await getCurrentUser().catch(() => null);
  if (!me) redirect('/login?next=/account/security/two-factor');

  const backupCodes = me.totpBackupHashes?.length ?? 0;

  return (
    <AccountPageShell
      lang={lang}
      active="security"
      kicker={t(lang, 'الأمان', 'Security')}
      title={t(lang, 'التحقق بخطوتين', 'Two-factor authentication')}
      sub={t(lang, 'كود من تطبيق المصادقة مع كل دخول.', 'A code from your authenticator app with every sign-in.')}
    >
      <div className={`panel p-5 ${me.totpEnabled ? 'border-emerald-500/30' : ''}`}>
        <p className="text-sm font-semibold text-white">
          {me.totpEnabled
            ? t(lang, 'التحقق بخطوتين مفعّل على حسابك.', 'Two-factor is on for your account.')
            : t(lang, 'التحقق بخطوتين مقفول دلوقتي.', 'Two-factor is off right now.')}
        </p>
        <p className="mt-1 text-xs text-white/50">
          {me.totpEnabled
            ? t(lang, `باقي ${backupCodes} كود احتياطي. لو خلصوا، اقفلها وفعّلها تاني عشان تجيب أكواد جديدة.`, `${backupCodes} backup codes left. If they run out, turn it off and on again to get a fresh set.`)
            : t(lang, 'فعّلها من الكارت تحت — هتحتاج تطبيق مصادقة زي Google Authenticator.', 'Turn it on from the card below — you will need an authenticator app such as Google Authenticator.')}
        </p>
      </div>
      <TwoFactorCard />
      <div className="panel p-5 text-xs leading-relaxed text-white/45">
        <p>
          {t(
            lang,
            'الأكواد الاحتياطية بتظهر مرة واحدة وقت التفعيل. خزّنها في مكان آمن — كل كود بيشتغل مرة واحدة لو فقدت الموبايل.',
            'Backup codes are shown once, at setup. Keep them somewhere safe — each one works once if you lose your phone.'
          )}
        </p>
      </div>
    </AccountPageShell>
  );
}
