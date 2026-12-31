import { cookies } from 'next/headers';
import { Lockdown } from '@/components/Lockdown';
import type { Lang } from '@/lib/i18n';

export const dynamic = 'force-dynamic';

export default function LockdownPage() {
  const lang: Lang = cookies().get('fortress_lang')?.value === 'en' ? 'en' : 'ar';
  return <Lockdown lang={lang} />;
}
