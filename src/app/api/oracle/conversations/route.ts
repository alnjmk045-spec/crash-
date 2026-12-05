import { ok, handleError } from '@/lib/http';
import { oracleActor, isOversight } from '@/lib/oracle/guard';
import { listConversations } from '@/lib/oracle/conversations';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Conversations the caller may read: their own, or the whole queue for
 * supervisors and above. Never anyone else's private chat.
 */
export async function GET(req: Request) {
  try {
    const actor = await oracleActor();
    const url = new URL(req.url);
    const status = url.searchParams.get('status') || undefined;
    const audience = url.searchParams.get('audience') || undefined;
    const q = url.searchParams.get('q') || undefined;
    const scope = url.searchParams.get('scope') || (isOversight(actor) ? 'all' : 'mine');

    if (scope === 'all' && !isOversight(actor)) {
      return ok({ conversations: await listConversations({ userId: actor.user.id, status, audience, q }) });
    }

    const conversations = await listConversations({
      userId: scope === 'all' ? null : actor.user.id,
      status,
      audience,
      q
    });

    return ok({ conversations, scope });
  } catch (e) {
    return handleError(e);
  }
}
