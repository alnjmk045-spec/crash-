import Link from 'next/link';
import { cookies } from 'next/headers';
import { EmptyState } from '@/components/v4/EmptyState';
import type { Lang } from '@/lib/i18n';

export const dynamic = 'force-dynamic';

/**
 * /staff/unavailable — shown when a signed-in account has no active staff row.
 *
 * Deliberately outside the staff gate: if it required staff context it would
 * redirect to itself. It explains the state in plain words and offers the two
 * real ways out (the main site, or signing in with the right account).
 */
export default function StaffUnavailable({ searchParams }: { searchParams?: { reason?: string } }) {
  const lang: Lang = cookies().get('fortress_lang')?.value === 'en' ? 'en' : 'ar';
  const ar = lang === 'ar';
  const inactive = searchParams?.reason === 'inactive';

  return (
    <div className="container-fx py-10">
      <div className="panel mx-auto max-w-lg p-6">
        <EmptyState
          title={
            inactive
              ? ar
                ? 'حسابك موقوف حاليًا'
                : 'Your staff account is deactivated'
              : ar
                ? 'حسابك مش مفعّل كموظف'
                : 'Your account is not an active staff account'
          }
          description={
            inactive
              ? ar
                ? 'سجلّك كموظف متوقف، فمساحة العمل مقفولة من الآن. ده بيحصل لو الإدارة أوقفت حسابك أو انتهى دورك في الفريق. كلّم الإدارة لو في حاجة محتاجة تتظبط، أو استخدم حسابك الشخصي في الموقع.'
                : 'Your staff record is deactivated, so the workspace is closed from now on. That happens when administration suspends the account or your role on the team ends. Contact administration if something needs fixing, or use your personal account on the site.'
              : ar
                ? 'مساحة عمل الموظفين بتفتح لحسابات الموظفين النشطة بس. لو حسابك اتوقف أو اتشال من الفريق، كلّم الإدارة. ولو بتستخدم حساب تاني، سجّل خروج وادخل بالحساب الصح.'
                : 'The staff workspace opens for active staff accounts only. If your account was deactivated or you left the team, contact administration. If you are on the wrong account, sign out and sign in with the right one.'
          }
          action={
            <div className="flex flex-wrap items-center justify-center gap-2">
              <Link href="/" className="btn-gold">
                {ar ? 'الرئيسية' : 'Home'}
              </Link>
              <Link href="/login" className="btn-outline">
                {ar ? 'تسجيل الدخول' : 'Sign in'}
              </Link>
            </div>
          }
        />
      </div>
    </div>
  );
}
