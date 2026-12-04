import { prisma } from '@/lib/db';
import { requireStaff } from '@/lib/auth';
import { ok, handleError, readJson, ApiError, clientIp } from '@/lib/http';
import { requirePermission } from '@/lib/rbac';
import { audit } from '@/lib/audit';
import { adminAdjustChips, ADMIN_CHIP_CAPS } from '@/lib/chips';
import { z } from 'zod';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/**
 * Admin-only demo chips. Play money for the casino: no cash value, no conversion, and this
 * route never touches points, earnings, wallets, redeem or payout.
 */
const schema = z.object({
  target: z.enum(['USER', 'ALL']),
  /** username, email or user id (target USER) */
  user: z.string().trim().min(1).max(120).optional(),
  mode: z.enum(['ADD', 'SET']).default('ADD'),
  amount: z.number().int().min(0).max(ADMIN_CHIP_CAPS.MAX_BALANCE),
  reason: z.string().trim().min(3).max(200),
  /** client-generated id so a double click cannot grant twice */
  requestId: z.string().min(8).max(64)
});

export async function GET() {
  try {
    const actor = await requireStaff();
    await requirePermission(actor, 'settings.write');
    const rows = await prisma.casinoLedger.findMany({
      where: { reason: 'ADMIN_GRANT' },
      orderBy: { createdAt: 'desc' },
      take: 40,
      select: { id: true, amount: true, note: true, balanceAfter: true, createdAt: true, user: { select: { username: true } } }
    });
    return ok({ caps: ADMIN_CHIP_CAPS, grants: rows });
  } catch (e) {
    return handleError(e);
  }
}

export async function POST(req: Request) {
  try {
    const actor = await requireStaff();
    await requirePermission(actor, 'settings.write');
    const b = schema.parse(await readJson(req));

    if (b.target === 'ALL') {
      if (!(actor.isRoot || actor.role === 'ROOT_ADMIN')) throw new ApiError(403, 'منح الجميع للأدمن فقط', 'FORBIDDEN');
      if (b.mode !== 'ADD') throw new ApiError(422, 'للجميع: إضافة فقط', 'ALL_ADD_ONLY');
      if (b.amount < 1 || b.amount > ADMIN_CHIP_CAPS.ALL_USERS_ADD) {
        throw new ApiError(422, `الحد الأقصى للجميع ${ADMIN_CHIP_CAPS.ALL_USERS_ADD} نقطة ترفيهية للمستخدم`, 'OVER_CAP');
      }
    } else {
      if (!b.user) throw new ApiError(422, 'اكتب اسم المستخدم', 'USER_REQUIRED');
      if (b.mode === 'ADD' && (b.amount < 1 || b.amount > ADMIN_CHIP_CAPS.PER_USER_ADD)) {
        throw new ApiError(422, `الحد الأقصى للمنحة ${ADMIN_CHIP_CAPS.PER_USER_ADD} نقطة ترفيهية`, 'OVER_CAP');
      }
    }

    const note = `منحة إدارية: ${b.reason}`.slice(0, 240);
    let users: { id: string }[];
    if (b.target === 'ALL') {
      users = await prisma.user.findMany({ where: { status: 'ACTIVE' }, select: { id: true } });
    } else {
      const u = b.user!;
      const found = await prisma.user.findFirst({
        where: { OR: [{ id: u }, { username: u.replace(/^@/, '') }, { email: u.toLowerCase() }] },
        select: { id: true }
      });
      if (!found) throw new ApiError(404, 'المستخدم غير موجود', 'NOT_FOUND');
      users = [found];
    }

    let granted = 0;
    let skipped = 0;
    let totalDelta = 0;
    const CHUNK = 100;
    for (let i = 0; i < users.length; i += CHUNK) {
      const slice = users.slice(i, i + CHUNK);
      await prisma.$transaction(async (tx) => {
        for (const u of slice) {
          const key = `admin-chips:${b.requestId}:${u.id}`;
          const dup = await tx.casinoLedger.findUnique({ where: { idempotencyKey: key }, select: { id: true } });
          if (dup) {
            skipped++;
            continue;
          }
          const r = await adminAdjustChips(tx, u.id, b.mode, b.amount, { note, idempotencyKey: key, refId: actor.id });
          if (r.delta !== 0) granted++;
          totalDelta += r.delta;
        }
      });
    }

    await audit({
      actorId: actor.id,
      action: 'CHIPS_GRANT',
      targetType: b.target === 'ALL' ? 'ALL_USERS' : 'User',
      targetId: b.target === 'ALL' ? 'all' : users[0].id,
      metadata: { mode: b.mode, amount: b.amount, reason: b.reason, users: users.length, granted, skipped, totalDelta },
      ip: clientIp(req)
    });
    return ok({ users: users.length, granted, skipped, totalDelta });
  } catch (e) {
    return handleError(e);
  }
}
