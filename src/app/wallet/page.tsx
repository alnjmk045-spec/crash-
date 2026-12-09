import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import WalletClient from './WalletClient';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'المحفظة' };

/**
 * Signed-out visitors used to get a line of text instead of the wallet. They now
 * go through the same gate as the rest of the member pages and come back here
 * after signing in. The screen is unchanged and lives in WalletClient.
 */
export default async function WalletPage() {
  const me = await getCurrentUser().catch(() => null);
  if (!me) redirect('/login?next=/wallet');
  const lang = cookies().get('fortress_lang')?.value === 'en' ? 'en' : 'ar';
  return <WalletClient lang={lang} />;
}
