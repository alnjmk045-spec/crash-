import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Withdraw' };

/**
 * /withdraw used to 404. The redemption screen already exists on /wallet: the
 * points tab turns points into earnings (the only conversion the engine pays),
 * and the earnings tab files the payout request. This route sends the member to
 * the conversion block instead of duplicating either flow.
 */
export default async function WithdrawPage() {
  const me = await getCurrentUser().catch(() => null);
  if (!me) redirect('/login?next=/withdraw');
  redirect('/wallet#redeem');
}
