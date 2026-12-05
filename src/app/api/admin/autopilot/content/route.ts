import { ok, handleError, readJson } from '@/lib/http';
import { requireUser } from '@/lib/auth';
import { requirePermission } from '@/lib/rbac';
import { contentAutopilotEnabled, contentDailyCap, runContentAutopilot } from '@/lib/autopilot-content';
import { prisma } from '@/lib/db';
import { z } from 'zod';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** The autopilot's content queue: what it wrote, and whether an image came back. */
export async function GET() {
  try {
    const user = await requireUser();
    await requirePermission(user, 'settings.read');

    const [drafts, enabled, cap] = await Promise.all([
      prisma.autopilotDraft.findMany({ orderBy: { createdAt: 'desc' }, take: 40 }),
      contentAutopilotEnabled(),
      contentDailyCap()
    ]);

    return ok({
      enabled,
      dailyCap: cap,
      drafts: drafts.map((d) => ({
        id: d.id,
        caption: d.caption,
        prompt: d.prompt,
        status: d.status,
        mediaUrl: d.mediaUrl,
        provider: d.provider,
        error: d.error,
        createdAt: d.createdAt
      }))
    });
  } catch (e) {
    return handleError(e);
  }
}

const schema = z.object({ action: z.literal('generate'), count: z.coerce.number().int().min(1).max(5).optional() });

/** Staff can ask for a draft right now instead of waiting for the morning cron. */
export async function POST(req: Request) {
  try {
    const user = await requireUser();
    await requirePermission(user, 'videos.moderate');
    const body = schema.parse(await readJson(req));
    const results = await runContentAutopilot({ max: body.count ?? 1 });
    return ok({ results });
  } catch (e) {
    return handleError(e);
  }
}
