import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Profile' };

/**
 * /profile used to 404. The member's profile screen already exists at
 * /account/profile (it reads the account, shows what people see, and links to
 * the edit/photo/display screens), so this route sends the member there instead
 * of keeping a second copy of that logic. Signed-out visitors go through the
 * same login gate as every other member page, with next= back to here.
 */
export default async function ProfilePage() {
  const me = await getCurrentUser().catch(() => null);
  if (!me) redirect('/login?next=/profile');
  redirect('/account/profile');
}
