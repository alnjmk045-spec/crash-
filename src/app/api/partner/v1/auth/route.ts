import { withPartnerKey } from '@/lib/partner/api-auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Checks a key and reports what it may do. Nothing secret comes back. */
export async function GET(req: Request) {
  return withPartnerKey(req, 'partner.read', async (ctx) => ({
    valid: true,
    partner: { code: ctx.code, level: ctx.level, status: ctx.status },
    scopes: ctx.scopes
  }));
}
