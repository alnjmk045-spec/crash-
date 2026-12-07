import { prisma } from '@/lib/db';
import { ok, fail, handleError, clientIp } from '@/lib/http';
import { hashIp } from '@/lib/antifraud';
import { hashApiKey, hasScope } from '@/lib/partner/api-keys';
import { checkRateLimit } from '@/lib/rate-limit';
import { statsForPartners } from '@/lib/partner/agents';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * The one public API endpoint that exists so far: a partner reads its own
 * account with a scoped key. Points are read-only here; nothing in the partner
 * API can move a balance.
 */
export async function GET(req: Request) {
  const started = Date.now();
  const path = '/api/partner/v1/me';
  const method = 'GET';
  const ip = hashIp(clientIp(req));
  let keyId: string | null = null;
  let partnerId: string | null = null;

  async function log(status: number) {
    try {
      await prisma.partnerApiLog.create({
        data: { keyId, partnerId, method, path, status, durationMs: Date.now() - started, ipHash: ip }
      });
    } catch {
      // A log write must never turn a good answer into an error.
    }
  }

  try {
    const header = req.headers.get('x-api-key') || '';
    const auth = req.headers.get('authorization') || '';
    const plain = header.trim() || (auth.toLowerCase().startsWith('bearer ') ? auth.slice(7).trim() : '');
    if (!plain) {
      await log(401);
      return fail(401, 'مفتاح API مطلوب', 'NO_KEY');
    }

    const key = await prisma.partnerApiKey.findUnique({
      where: { keyHash: hashApiKey(plain) },
      select: {
        id: true,
        scopes: true,
        revokedAt: true,
        partner: { select: { id: true, code: true, level: true, status: true, createdAt: true, userId: true } }
      }
    });
    if (!key) {
      await log(401);
      return fail(401, 'المفتاح غير صالح', 'BAD_KEY');
    }
    keyId = key.id;
    partnerId = key.partner.id;
    if (key.revokedAt) {
      await log(401);
      return fail(401, 'المفتاح ملغي', 'KEY_REVOKED');
    }
    if (key.partner.status === 'SUSPENDED') {
      await log(403);
      return fail(403, 'حساب الشريك موقوف', 'SUSPENDED');
    }
    if (!hasScope(key.scopes, 'partner.read')) {
      await log(403);
      return fail(403, 'المفتاح مش معاه صلاحية partner.read', 'FORBIDDEN');
    }

    // Per key, not per IP: one partner's integration cannot spend another's budget.
    await checkRateLimit(`partner-api:${key.id}`, 120, 60);

    const stats = (await statsForPartners([key.partner.id])).get(key.partner.id) ?? null;
    await prisma.partnerApiKey.update({ where: { id: key.id }, data: { lastUsedAt: new Date() } }).catch(() => null);

    await log(200);
    return ok({
      partner: {
        code: key.partner.code,
        level: key.partner.level,
        status: key.partner.status,
        createdAt: key.partner.createdAt
      },
      stats: stats
        ? {
            clicks: stats.clicks,
            signups: stats.signups,
            pendingPoints: stats.pendingPoints,
            paidPoints: stats.paidPoints
          }
        : null,
      scopes: key.scopes
    });
  } catch (e) {
    await log(500);
    return handleError(e);
  }
}
