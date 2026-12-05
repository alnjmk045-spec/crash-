import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { getClubAccount } from '@/lib/club/auth';
import { ClubLoginForm } from '@/components/club/ClubLoginForm';
import type { Lang } from '@/lib/i18n';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Sign in' };

export default async function ClubLoginPage() {
  const lang: Lang = cookies().get('fortress_lang')?.value === 'en' ? 'en' : 'ar';
  const me = await getClubAccount().catch(() => null);
  if (me) redirect('/club');
  return <ClubLoginForm lang={lang} />;
}
