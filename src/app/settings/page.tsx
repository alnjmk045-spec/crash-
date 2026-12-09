import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import SettingsClient from './SettingsClient';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'الإعدادات' };

/**
 * The settings screen used to answer a signed-out visitor with a line of text
 * and no way back. It now goes through the same gate as the rest of the member
 * pages: /login?next=/settings, so the member lands back here after signing in.
 * The screen itself is unchanged and lives in SettingsClient.
 */
export default async function SettingsPage() {
  const me = await getCurrentUser().catch(() => null);
  if (!me) redirect('/login?next=/settings');
  return <SettingsClient />;
}
