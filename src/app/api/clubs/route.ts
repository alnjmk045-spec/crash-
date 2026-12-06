import { z } from 'zod';
import { getCurrentUser, requireUser } from '@/lib/auth';
import { ok, handleError, readJson } from '@/lib/http';
import { checkRateLimit } from '@/lib/rate-limit';
import { createGroup, listGroups, myMemberships } from '@/lib/club-groups';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const createSchema = z.object({
  name: z.string().trim().min(3).max(60),
  description: z.string().trim().max(400).optional().or(z.literal('')),
  pricePoints: z.coerce.number().int().min(100).max(100_000),
  memberLimit: z.coerce.number().int().min(0).max(10_000).optional()
});

/** Public list of clubs, plus the memberships of whoever is signed in. */
export async function GET() {
  try {
    const me = await getCurrentUser().catch(() => null);
    const [groups, mine] = await Promise.all([listGroups(), me ? myMemberships(me.id) : Promise.resolve([])]);
    return ok({
      groups,
      mine: mine.map((m) => ({ slug: m.group.slug, name: m.group.name, expiresAt: m.expiresAt })),
      signedIn: Boolean(me)
    });
  } catch (e) {
    return handleError(e);
  }
}

/** Opens a club. The owner sets the monthly dues in points. */
export async function POST(req: Request) {
  try {
    const user = await requireUser();
    await checkRateLimit(`club-create:${user.id}`, 5, 24 * 60 * 60);
    const body = createSchema.parse(await readJson(req));
    const group = await createGroup(user.id, {
      name: body.name,
      description: body.description || undefined,
      pricePoints: body.pricePoints,
      memberLimit: body.memberLimit ?? null
    });
    return ok({ group: { slug: group.slug, name: group.name, pricePoints: group.pricePoints } }, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}
