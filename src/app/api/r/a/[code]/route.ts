import { NextResponse } from 'next/server';
import { recordAffiliateClick } from '@/lib/affiliate';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Public short link for an affiliate product. Counts the visit, then sends the
 * visitor to the merchant. Nothing here charges anyone or moves money.
 */
export async function GET(req: Request, { params }: { params: { code: string } }) {
  const code = decodeURIComponent(params.code || '').trim().slice(0, 60);
  const hit = await recordAffiliateClick(code, req.headers.get('referer')).catch(() => null);

  const fallback = new URL('/affiliate', new URL(req.url).origin);
  const res = NextResponse.redirect(hit?.targetUrl ?? fallback.toString(), 302);
  res.headers.set('Cache-Control', 'no-store');
  return res;
}
