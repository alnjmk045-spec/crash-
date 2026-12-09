import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import TasksClient from './TasksClient';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'المهام' };

/**
 * Same gate as the other member pages: /login?next=/tasks, so the member lands
 * back on the task list instead of a page that only says they must sign in.
 */
export default async function TasksPage() {
  const me = await getCurrentUser().catch(() => null);
  if (!me) redirect('/login?next=/tasks');
  return <TasksClient />;
}
