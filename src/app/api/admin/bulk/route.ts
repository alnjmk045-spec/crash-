import { requireStaff } from '@/lib/auth';
import { ok, handleError, readJson, clientIp, ApiError } from '@/lib/http';
import { requirePermission, type Permission } from '@/lib/rbac';
import { assignTicket, moderateVideo, resolveReport, setUserStatus, setUserVerified } from '@/lib/admin-ops';
import { z } from 'zod';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/**
 * Bulk actions.
 *
 * Every action runs the same operation as its single-item counterpart, item by
 * item, with one audit row per item. A partial failure is reported per item and
 * the rest of the batch still runs: a queue that aborts on item 3 of 40 and
 * tells you nothing is worse than a queue that says exactly which three failed.
 */
const schema = z.object({
  action: z.enum([
    'user.status',
    'user.verify',
    'user.unverify',
    'video.publish',
    'video.reject',
    'report.resolve',
    'report.reject',
    'ticket.assign'
  ]),
  ids: z.array(z.string().min(1)).min(1).max(200),
  params: z
    .object({
      status: z.string().optional(),
      note: z.string().max(500).optional(),
      assigneeId: z.string().nullable().optional()
    })
    .default({})
});

const PERMISSION: Record<string, Permission> = {
  'user.status': 'users.write',
  'user.verify': 'users.write',
  'user.unverify': 'users.write',
  'video.publish': 'videos.moderate',
  'video.reject': 'videos.moderate',
  'report.resolve': 'reports.resolve',
  'report.reject': 'reports.resolve',
  'ticket.assign': 'support.reply'
};

export async function POST(req: Request) {
  try {
    const actor = await requireStaff();
    const ip = clientIp(req);
    const { action, ids, params } = schema.parse(await readJson(req));
    await requirePermission(actor, PERMISSION[action]);

    const ctx = { actorId: actor.id, ip };
    const results: { id: string; ok: boolean; error?: string }[] = [];

    for (const id of ids) {
      try {
        switch (action) {
          case 'user.status': {
            const status = z.enum(['ACTIVE', 'SUSPENDED', 'BANNED']).parse(params.status);
            await setUserStatus(ctx, id, status);
            break;
          }
          case 'user.verify':
            await setUserVerified(ctx, id, true, params.note ?? null);
            break;
          case 'user.unverify':
            await setUserVerified(ctx, id, false, params.note ?? null);
            break;
          case 'video.publish':
            await moderateVideo(ctx, id, 'PUBLISHED', params.note ?? null);
            break;
          case 'video.reject':
            await moderateVideo(ctx, id, 'REJECTED', params.note ?? null);
            break;
          case 'report.resolve':
            await resolveReport(ctx, id, 'RESOLVED', params.note ?? null);
            break;
          case 'report.reject':
            await resolveReport(ctx, id, 'REJECTED', params.note ?? null);
            break;
          case 'ticket.assign':
            await assignTicket(ctx, id, params.assigneeId ?? null);
            break;
        }
        results.push({ id, ok: true });
      } catch (e) {
        results.push({ id, ok: false, error: e instanceof Error ? e.message : 'FAILED' });
      }
    }

    const failed = results.filter((r) => !r.ok).length;
    return ok({ action, total: ids.length, succeeded: ids.length - failed, failed, results });
  } catch (e) {
    return handleError(e);
  }
}
