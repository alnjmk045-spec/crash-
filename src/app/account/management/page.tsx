import Link from 'next/link';
import { redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { AccountPageShell } from '@/components/account/AccountPageShell';
import { ExportButton } from '@/components/account/ExportButton';
import { VerifyEmailCard } from '@/components/VerifyEmailCard';
import { TelegramLinkCard } from '@/components/TelegramLinkCard';
import { formatInTimezone, resolveTimezone, t, type Lang } from '@/lib/account-settings';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Account management' };

export default async function ManagementPage() {
  const lang: Lang = cookies().get('fortress_lang')?.value === 'en' ? 'en' : 'ar';
  const me = await getCurrentUser().catch(() => null);
  if (!me) redirect('/login?next=/account/management');

  const profile = await prisma.profile.findUnique({ where: { userId: me.id }, select: { timezone: true } });
  const timezone = resolveTimezone(profile?.timezone);

  return (
    <AccountPageShell
      lang={lang}
      active="management"
      kicker={t(lang, 'إدارة الحساب', 'Account management')}
      title={t(lang, 'إدارة الحساب', 'Account management')}
      sub={t(lang, 'حالة الحساب، التحقق من البريد، تيليجرام، ونسخة من بياناتك.', 'Account status, email verification, Telegram and a copy of your data.')}
    >
      <div className="panel p-5">
        <h2 className="text-sm font-semibold text-gold-200">{t(lang, 'حالة الحساب', 'Account status')}</h2>
        <dl className="mt-3 space-y-2 text-xs text-white/60">
          <div className="flex justify-between gap-4">
            <dt>{t(lang, 'البريد', 'Email')}</dt>
            <dd dir="ltr">{me.email}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt>{t(lang, 'اسم المستخدم', 'Handle')}</dt>
            <dd dir="ltr">@{me.username}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt>{t(lang, 'الحالة', 'Status')}</dt>
            <dd>{me.status === 'ACTIVE' ? t(lang, 'نشط', 'Active') : me.status}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt>{t(lang, 'اتعمل في', 'Created')}</dt>
            <dd>{formatInTimezone(me.createdAt, timezone, lang)}</dd>
          </div>
        </dl>
      </div>

      <VerifyEmailCard />
      <TelegramLinkCard />

      <div className="panel p-5">
        <h2 className="text-sm font-semibold text-gold-200">{t(lang, 'نسخة من بياناتك', 'A copy of your data')}</h2>
        <p className="mt-1 text-[11px] leading-relaxed text-white/45">
          {t(
            lang,
            'ملف JSON فيه بياناتك الشخصية وإعداداتك ومحتواك وسجل الدخول. كشوف المحفظة والسحوبات بتتصدّر من صفحة المحفظة.',
            'A JSON file with your profile, settings, content and sign-in history. Wallet and withdrawal statements are exported from the wallet pages.'
          )}
        </p>
        <div className="mt-3">
          <ExportButton lang={lang} />
        </div>
      </div>

      <div className="panel p-5">
        <h2 className="text-sm font-semibold text-gold-200">{t(lang, 'صفحات قانونية ومساعدة', 'Help and legal')}</h2>
        <ul className="mt-2 space-y-1 text-xs">
          <li>
            <Link href="/help" className="text-gold-300 hover:underline">
              {t(lang, 'مركز المساعدة', 'Help centre')}
            </Link>
          </li>
          <li>
            <Link href="/terms" className="text-gold-300 hover:underline">
              {t(lang, 'الشروط والأحكام', 'Terms')}
            </Link>
          </li>
          <li>
            <Link href="/privacy" className="text-gold-300 hover:underline">
              {t(lang, 'سياسة الخصوصية', 'Privacy policy')}
            </Link>
          </li>
        </ul>
      </div>

      <div className="panel border-red-500/25 p-5">
        <h2 className="text-sm font-semibold text-red-300">{t(lang, 'إغلاق الحساب', 'Close the account')}</h2>
        <p className="mt-1 text-[11px] leading-relaxed text-white/45">
          {t(lang, 'فيه فترة سماح 14 يوم وتقدر تلغي الطلب في أي وقت.', 'There is a 14-day cooling-off, and you can cancel at any time.')}
        </p>
        <Link href="/account/delete" className="btn-outline mt-3 inline-block text-xs">
          {t(lang, 'فتح صفحة الحذف', 'Open the deletion page')}
        </Link>
      </div>
    </AccountPageShell>
  );
}
