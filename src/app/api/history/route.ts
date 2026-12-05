import { requireUser } from '@/lib/auth';
import { checkRateLimit } from '@/lib/rate-limit';
import { handleError, ok, readJson } from '@/lib/http';
import { recordView, listHistory, clearHistory, historySchema, HISTORY_KINDS, type HistoryKind } from '@/lib/library';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  try {
    const user = await requireUser();
    const url = new URL(req.url);
    const raw = url.searchParams.get('kind');
    const kind = (HISTORY_KINDS as readonly string[]).includes(raw || '') ? (raw as HistoryKind) : undefined;
    const items = await listHistory(user.id, kind, Number(url.searchParams.get('take') || 60));
    return ok({
      items: items.map((i) => ({ id: i.id, kind: i.kind, targetId: i.targetId, title: i.title, href: i.href, viewedAt: i.viewedAt.toISOString() }))
    });
  } catch (e) {
    return handleError(e);
  }
}

/** Recording a view is cheap and frequent, so it is rate limited generously. */
export async function POST(req: Request) {
  try {
    const user = await requireUser();
    await checkRateLimit(`history:${user.id}`, 300, 3600);
    const input = historySchema.parse(await readJson(req));
    const row = await recordView(user.id, input);
    return ok({ recorded: true, id: row.id });
  } catch (e) {
    return handleError(e);
  }
}

export async function DELETE(req: Request) {
  try {
    const user = await requireUser();
    const raw = new URL(req.url).searchParams.get('kind');
    const kind = (HISTORY_KINDS as readonly string[]).includes(raw || '') ? (raw as HistoryKind) : undefined;
    return ok(await clearHistory(user.id, kind));
  } catch (e) {
    return handleError(e);
  }
}
