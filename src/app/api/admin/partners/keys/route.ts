import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { requirePermission } from '@/lib/rbac';
import { ok, fail, handleError, readJson, clientIp } from '@/lib/http';
import { audit } from '@/lib/audit';
import { hashIp } from '@/lib/antifraud';
import {
  PARTNER_API_SCOPES,
  cleanScopes,
  generateApiKey
} from '@/lib/partner/api-keys';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const createSchema = z.object({
  partnerId: z.string().min(1),
  name: z.string().trim().min(2).max(60),
  scopes: z.array(z.string()).max(10)
});

const revokeSchema = z.object({ id: z.string().min(1) });

/**
 * Partner API keys. A key is returned in full once, at creation; afterwards
 * the desk only ever sees its prefix, so a key cannot be read back out.
 */
export async function GET() {
  try {
    const actor = await requireUser();
    await requirePermission(actor, 'partners.read');

    const [keys, partners, calls] = await Promise.all([
      prisma.partnerApiKey.findMany({
        orderBy: { createdAt: 'desc' },
        take: 200,
        select: {
          id: true,
          name: true,
          prefix: true,
          scopes: true,
          lastUsedAt: true,
          revokedAt: true,
          createdAt: true,
          partner: { select: { id: true, code: true, user: { select: { username: true } } } }
        }
      }),
      prisma.partner.findMany({
        orderBy: { code: 'asc' },
        take: 200,
        select: { id: true, code: true, status: true, user: { select: { username: true } } }
      }),
      prisma.partnerApiLog.count({ where: { createdAt: { gte: new Date(Date.now() - 24 * 3600 * 1000) } } })
    ]);

    return ok({
      keys: keys.map((k) => ({
        id: k.id,
        name: k.name,
        prefix: k.prefix,
        scopes: k.scopes,
        lastUsedAt: k.lastUsedAt,
        revokedAt: k.revokedAt,
        createdAt: k.createdAt,
        partnerId: k.partner.id,
        code: k.partner.code,
        username: k.partner.user.username
      })),
      partners: partners.map((p) => ({ id: p.id, code: p.code, status: p.status, username: p.user.username })),
      scopes: PARTNER_API_SCOPES,
      calls24h: calls
    });
  } catch (e) {
    return handleError(e);
  }
}

export async function POST(req: Request) {
  try {
    const actor = await requireUser();
    await requirePermission(actor, 'partners.manage');
    const body = createSchema.parse(await readJson(req));

    const partner = await prisma.partner.findUnique({
      where: { id: body.partnerId },
      select: { id: true, code: true, status: true }
    });
    if (!partner) return fail(404, 'الشريك غير موجود', 'NOT_FOUND');
    // A key is access to a partner's data, so a suspended partner gets none.
    if (partner.status === 'SUSPENDED') return fail(409, 'الشريك موقوف، مفيش مفاتيح', 'SUSPENDED');

    const scopes = cleanScopes(body.scopes);
    if (scopes.length === 0) return fail(400, 'اختر صلاحية واحدة على الأقل', 'NO_SCOPES');

    const { plain, prefix, hash } = generateApiKey();
    const key = await prisma.partnerApiKey.create({
      data: { partnerId: partner.id, name: body.name, prefix, keyHash: hash, scopes, createdById: actor.id }
    });

    await audit({
      actorId: actor.id,
      action: 'PARTNER_KEY_CREATE',
      targetType: 'PartnerApiKey',
      targetId: key.id,
      metadata: { partnerId: partner.id, code: partner.code, scopes },
      ip: hashIp(clientIp(req))
    });

    return ok({
      key: { id: key.id, name: key.name, prefix: key.prefix, scopes: key.scopes, code: partner.code },
      plain,
      note: 'المفتاح ده مش هيتعرض تاني. انسخه دلوقتي.'
    });
  } catch (e) {
    return handleError(e);
  }
}

export async function DELETE(req: Request) {
  try {
    const actor = await requireUser();
    await requirePermission(actor, 'partners.manage');
    const body = revokeSchema.parse(await readJson(req));

    const key = await prisma.partnerApiKey.findUnique({
      where: { id: body.id },
      select: { id: true, partnerId: true, revokedAt: true }
    });
    if (!key) return fail(404, 'المفتاح غير موجود', 'NOT_FOUND');
    if (key.revokedAt) return ok({ revoked: true, already: true });

    await prisma.partnerApiKey.update({ where: { id: key.id }, data: { revokedAt: new Date() } });
    await audit({
      actorId: actor.id,
      action: 'PARTNER_KEY_REVOKE',
      targetType: 'PartnerApiKey',
      targetId: key.id,
      metadata: { partnerId: key.partnerId },
      ip: hashIp(clientIp(req))
    });
    return ok({ revoked: true, already: false });
  } catch (e) {
    return handleError(e);
  }
}
