import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import StudioClient from './StudioClient';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'الاستوديو' };

/**
 * Same gate as the other member pages: a signed-out visitor goes to
 * /login?next=/studio instead of landing on a screen that cannot work for them.
 */
export default async function StudioPage() {
  const me = await getCurrentUser().catch(() => null);
  if (!me) redirect('/login?next=/studio');
  return <StudioClient />;
}
