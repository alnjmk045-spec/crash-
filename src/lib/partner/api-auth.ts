import { prisma } from '@/lib/db';
import { ApiError, clientIp, handleError, ok } from '@/lib/http';
import { hashIp } from '@/lib/antifraud';
import { checkRateLimit } from '@/lib/rate-limit';
import { hashApiKey, hasScope, type PartnerApiScope } from './api-keys';

export type PartnerKeyContext = {
  keyId: string;
  partnerId: string;
  code: string;
  level: string;
  status: string;
  scopes: string[];
};

/** Reads the key from x-api-key or an Authorization bearer header. */
function plainKey(req: Request): string {
  const header = req.headers.get('x-api-key') || '';
  if (header.trim()) return header.trim();
  const auth = req.headers.get('authorization') || '';
  return auth.toLowerCase().startsWith('bearer ') ? auth.slice(7).trim() : '';
}

async function authenticate(req: Request, scope: PartnerApiScope): Promise<PartnerKeyContext> {
  const plain = plainKey(req);
  if (!plain) throw new ApiError(401, 'مفتاح API مطلوب', 'NO_KEY');

  const key = await prisma.partnerApiKey.findUnique({
    where: { keyHash: hashApiKey(plain) },
    select: {
      id: true,
      scopes: true,
      revokedAt: true,
      partner: { select: { id: true, code: true, level: true, status: true } }
    }
  });
  if (!key) throw new ApiError(401, 'المفتاح غير صالح', 'BAD_KEY');
  if (key.revokedAt) throw new ApiError(401, 'المفتاح ملغي', 'KEY_REVOKED');
  if (key.partner.status === 'SUSPENDED') throw new ApiError(403, 'حساب الشريك موقوف', 'SUSPENDED');
  if (!hasScope(key.scopes, scope)) throw new ApiError(403, `المفتاح مش معاه صلاحية ${scope}`, 'FORBIDDEN');

  // Per key, not per IP: one integration cannot spend another partner's budget.
  await checkRateLimit(`partner-api:${key.id}`, 120, 60);
  await prisma.partnerApiKey.update({ where: { id: key.id }, data: { lastUsedAt: new Date() } }).catch(() => null);

  return {
    keyId: key.id,
    partnerId: key.partner.id,
    code: key.partner.code,
    level: key.partner.level,
    status: key.partner.status,
    scopes: key.scopes
  };
}

/**
 * One gate for every partner API route: key, scope, rate limit, request log and
 * error shape. Each route supplies the scope its data needs and a handler.
 */
export async function withPartnerKey<T>(
  req: Request,
  scope: PartnerApiScope,
  handler: (ctx: PartnerKeyContext) => Promise<T>
): Promise<Response> {
  const started = Date.now();
  const path = new URL(req.url).pathname;
  let keyId: string | null = null;
  let partnerId: string | null = null;
  let status = 500;

  try {
    const ctx = await authenticate(req, scope);
    keyId = ctx.keyId;
    partnerId = ctx.partnerId;
    const data = await handler(ctx);
    status = 200;
    return ok(data);
  } catch (e) {
    status = e instanceof ApiError ? e.status : 500;
    return handleError(e);
  } finally {
    try {
      await prisma.partnerApiLog.create({
        data: {
          keyId,
          partnerId,
          method: req.method,
          path,
          status,
          durationMs: Date.now() - started,
          ipHash: hashIp(clientIp(req))
        }
      });
    } catch {
      // A log write must never turn a good answer into an error.
    }
  }
}
