import { requireUser } from '@/lib/auth';
import { handleError, ok } from '@/lib/http';
import { activityFeed, ACTIVITY_TYPES, type ActivityType } from '@/lib/analytics';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  try {
    const user = await requireUser();
    const url = new URL(req.url);
    const raw = url.searchParams.get('type') || 'all';
    const type: ActivityType = (ACTIVITY_TYPES as readonly string[]).includes(raw) ? (raw as ActivityType) : 'all';
    const data = await activityFeed(user.id, {
      type,
      take: Number(url.searchParams.get('take') || 30),
      before: url.searchParams.get('cursor')
    });
    return ok({ ...data, type });
  } catch (e) {
    return handleError(e);
  }
}
