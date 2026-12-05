import { getCurrentUser, requireUser } from '@/lib/auth';
import { checkRateLimit } from '@/lib/rate-limit';
import { handleError, ok, readJson } from '@/lib/http';
import { createSpace, listSpaces, spaceSchema, SPACE_KINDS, type SpaceKind } from '@/lib/community';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  try {
    const me = await getCurrentUser().catch(() => null);
    const url = new URL(req.url);
    const kindRaw = url.searchParams.get('kind');
    const kind = (SPACE_KINDS as readonly string[]).includes(kindRaw || '') ? (kindRaw as SpaceKind) : undefined;
    const spaces = await listSpaces({ kind, viewerId: me?.id ?? null, mine: url.searchParams.get('mine') === '1' });
    return ok({
      spaces: spaces.map((s) => ({
        id: s.id,
        slug: s.slug,
        kind: s.kind,
        name: s.name,
        description: s.description,
        icon: s.icon,
        visibility: s.visibility,
        memberCount: s.memberCount,
        postCount: s.postCount,
        owner: { username: s.owner.username, displayName: s.owner.profile?.displayName || s.owner.username, avatarUrl: s.owner.profile?.avatarUrl || null }
      }))
    });
  } catch (e) {
    return handleError(e);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    await checkRateLimit(`community-space:${user.id}`, 5, 86400);
    const input = spaceSchema.parse(await readJson(req));
    const space = await createSpace(user.id, input);
    return ok({ space: { id: space.id, slug: space.slug, kind: space.kind, name: space.name } }, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}
