import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { getClubAccount } from '@/lib/club/auth';
import { ClubRegisterForm } from '@/components/club/ClubRegisterForm';
import type { Lang } from '@/lib/i18n';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Create account' };

export default async function ClubRegisterPage() {
  const lang: Lang = cookies().get('fortress_lang')?.value === 'en' ? 'en' : 'ar';
  const me = await getClubAccount().catch(() => null);
  if (me) redirect('/club');

  const h = headers();
  const detected = (h.get('x-vercel-ip-country') || h.get('cf-ipcountry') || '').toUpperCase() || null;

  return <ClubRegisterForm lang={lang} detectedCountry={detected} />;
}
