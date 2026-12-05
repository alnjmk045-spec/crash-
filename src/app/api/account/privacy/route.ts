import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { ok, fail, handleError, readJson, clientIp } from '@/lib/http';
import { checkRateLimit } from '@/lib/rate-limit';
import { audit } from '@/lib/audit';
import { privacyFromProfile, parsePrivacyPatch } from '@/lib/account-settings';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const SELECT = { followersVisible: true, dmEnabled: true, profileVisible: true, searchVisible: true } as const;

async function load(me: { id: string; username: string }) {
  return prisma.profile.upsert({
    where: { userId: me.id },
    update: {},
    create: { userId: me.id, displayName: me.username },
    select: SELECT
  });
}

/** Who can see me, message me and find me. Enforced on /u/<handle>, /api/search and the DM route. */
export async function GET() {
  try {
    const me = await requireUser();
    return ok({ privacy: privacyFromProfile(await load(me)) });
  } catch (e) {
    return handleError(e);
  }
}

export async function PATCH(req: Request) {
  try {
    const me = await requireUser();
    await checkRateLimit(`account-privacy:${me.id}`, 40, 3600);
    const patch = parsePrivacyPatch(await readJson(req));
    if (!patch) return fail(400, 'قيم الخصوصية لازم تكون صح/غلط', 'INVALID_PRIVACY');
    if (Object.keys(patch).length === 0) return fail(400, 'مفيش تغيير مطلوب', 'EMPTY_PATCH');
    await load(me);
    const updated = await prisma.profile.update({ where: { userId: me.id }, data: patch, select: SELECT });
    await audit({ actorId: me.id, action: 'SETTINGS_UPDATE', targetType: 'privacy', metadata: { ...patch }, ip: clientIp(req) });
    return ok({ privacy: privacyFromProfile(updated) });
  } catch (e) {
    return handleError(e);
  }
}
