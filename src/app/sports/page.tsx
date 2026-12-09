import Link from 'next/link';
import { cookies } from 'next/headers';
import { notFound } from 'next/navigation';
import { AdsterraNativeBanner } from '@/components/Adsterra';
import { SPORTS_ENABLED } from '@/lib/feature-flags';
import { getCurrentUser } from '@/lib/auth';
import { SportsClient } from '@/components/sports/SportsClient';
import type { Lang } from '@/lib/i18n';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Sports' };

export default async function SportsPage() {
  if (!SPORTS_ENABLED) notFound();
  const lang: Lang = cookies().get('fortress_lang')?.value === 'en' ? 'en' : 'ar';
  const me = await getCurrentUser().catch(() => null);

  if (!me) {
    return (
      <div className="mx-auto max-w-md py-16 text-center">
        <h1 className="heading">{lang === 'ar' ? 'الرياضة' : 'Sports'}</h1>
        <p className="muted mt-3 text-sm">
          {lang === 'ar'
            ? 'سجّل الدخول للوصول إلى الرهانات التجريبية ورصيد DEMO.'
            : 'Sign in to access demo predictions and your DEMO balance.'}
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Link href="/login" className="btn-luxe h-10 px-5">
            {lang === 'ar' ? 'دخول' : 'Sign in'}
          </Link>
          <Link href="/register" className="btn-ghost h-10 px-5">
            {lang === 'ar' ? 'حساب جديد' : 'Create account'}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <>
      <SportsClient lang={lang} />
      <div className="container-fx pb-8">
        <AdsterraNativeBanner lang={lang} />
      </div>
    </>
  );
}
