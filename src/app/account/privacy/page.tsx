import { redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import { getCurrentUser } from '@/lib/auth';
import { AccountPageShell } from '@/components/account/AccountPageShell';
import { PrivacyForm } from '@/components/account/PrivacyForm';
import { t, type Lang } from '@/lib/account-settings';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Privacy' };

export default async function PrivacyPage() {
  const lang: Lang = cookies().get('fortress_lang')?.value === 'en' ? 'en' : 'ar';
  const me = await getCurrentUser().catch(() => null);
  if (!me) redirect('/login?next=/account/privacy');

  return (
    <AccountPageShell
      lang={lang}
      active="privacy"
      kicker={t(lang, 'الخصوصية', 'Privacy')}
      title={t(lang, 'مين يشوفك ويكلمك', 'Who sees you and who can reach you')}
      sub={t(lang, 'كل مفتاح هنا بيتطبق فعليًا على الصفحة والبحث والرسائل.', 'Every switch here is enforced on the page, in search and in messages.')}
    >
      <PrivacyForm lang={lang} />
      <div className="panel p-5 text-[11px] leading-relaxed text-white/40">
        <p>
          {t(
            lang,
            'قائمة المتابعين بتتقفل في صفحتك العامة. استقبال الرسائل بيتطبق لما حد يحاول يبدأ محادثة معاك. الملف العام بيغطي صفحتك على /u، والبحث بيمنع اسمك من نتايج البحث.',
            'The followers switch closes the list on your public page. The messages switch is enforced when someone tries to start a chat with you. The public profile switch covers your /u page, and the search switch keeps your name out of search results.'
          )}
        </p>
      </div>
    </AccountPageShell>
  );
}
