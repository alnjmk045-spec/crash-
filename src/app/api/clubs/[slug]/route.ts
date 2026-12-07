import { z } from 'zod';
import { getCurrentUser, requireUser } from '@/lib/auth';
import { ok, handleError, readJson } from '@/lib/http';
import { checkRateLimit } from '@/lib/rate-limit';
import { groupBySlug, groupOwnerStats, joinGroup, myMemberships } from '@/lib/club-groups';
import { publicOwnerName } from '@/lib/club-groups';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const joinSchema = z.object({ months: z.coerce.number().int().min(1).max(12).default(1) });

/** One club: its terms, whether I am a member, and the owner's own numbers. */
export async function GET(_req: Request, { params }: { params: { slug: string } }) {
  try {
    const me = await getCurrentUser().catch(() => null);
    const group = await groupBySlug(params.slug);
    if (!group) return ok({ group: null });

    const [mine, stats] = await Promise.all([
      me ? myMemberships(me.id) : Promise.resolve([]),
      me && me.id === group.ownerId ? groupOwnerStats(group.id) : Promise.resolve(null)
    ]);

    return ok({
      group: {
        slug: group.slug,
        name: group.name,
        description: group.description,
        owner: publicOwnerName(group.owner),
        pricePoints: group.pricePoints,
        members: group._count.members,
        memberLimit: group.memberLimit
      },
      mine: mine.find((m) => m.group.slug === group.slug)?.expiresAt ?? null,
      ownerStats: stats
    });
  } catch (e) {
    return handleError(e);
  }
}

/** Pays dues: points out of the member, a share into the owner. */
export async function POST(req: Request, { params }: { params: { slug: string } }) {
  try {
    const user = await requireUser();
    await checkRateLimit(`club-join:${user.id}`, 10, 60 * 60);
    const body = joinSchema.parse(await readJson(req).catch(() => ({})));
    const result = await joinGroup(user.id, params.slug, body.months);
    return ok(result, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}
