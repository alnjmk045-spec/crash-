import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { ApiError, handleError, ok, readJson } from '@/lib/http';
import { checkRateLimit } from '@/lib/rate-limit';
import { audit } from '@/lib/audit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * First-run owner bootstrap.
 *
 * The production database has no ROOT_ADMIN until someone claims it, and the
 * seed script is never run against production. This endpoint lets the very
 * first authenticated visitor promote themselves to ROOT_ADMIN — and only
 * while the platform has no owner at all.
 *
 * It is deliberately one-shot: the moment a ROOT_ADMIN exists the endpoint
 * returns 409 forever, so it cannot be used to escalate later. Promotion
 * requires an existing, logged-in, ACTIVE account, so the caller already
 * proved they control the mailbox.
 */
export async function GET() {
  try {
    const owner = await prisma.user.findFirst({
      where: { OR: [{ role: 'ROOT_ADMIN' }, { isRoot: true }] },
      select: { id: true, username: true, email: true, createdAt: true }
    });
    return ok({
      claimed: Boolean(owner),
      owner: owner
        ? { username: owner.username, email: owner.email, createdAt: owner.createdAt }
        : null
    });
  } catch (e) {
    return handleError(e);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    await checkRateLimit(`claim-owner:${user.id}`, 5, 3600);

    const existing = await prisma.user.findFirst({
      where: { OR: [{ role: 'ROOT_ADMIN' }, { isRoot: true }] },
      select: { id: true }
    });
    if (existing) {
      throw new ApiError(
        409,
        'المالك مُعيَّن بالفعل / An owner already exists',
        'OWNER_ALREADY_CLAIMED'
      );
    }

    const body = (await readJson(req).catch(() => ({}))) as { confirm?: unknown };
    const confirm = typeof body.confirm === 'string' ? body.confirm.trim() : '';
    if (confirm !== 'CLAIM-OWNER') {
      throw new ApiError(
        422,
        'أكّد العملية بكتابة CLAIM-OWNER / Confirm by sending "CLAIM-OWNER"',
        'CONFIRMATION_REQUIRED'
      );
    }

    const promoted = await prisma.user.update({
      where: { id: user.id },
      data: { role: 'ROOT_ADMIN', isRoot: true, emailVerified: true, status: 'ACTIVE' },
      select: { id: true, username: true, email: true, role: true }
    });

    await audit({
      actorId: user.id,
      action: 'ROOT_OWNER_CLAIMED',
      targetType: 'User',
      targetId: user.id,
      metadata: { email: promoted.email }
    });

    return ok({ user: promoted });
  } catch (e) {
    return handleError(e);
  }
}
