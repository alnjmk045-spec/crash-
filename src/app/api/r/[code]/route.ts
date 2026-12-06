import { NextResponse } from 'next/server';
import { clientIp } from '@/lib/http';
import { recordClick } from '@/lib/partners';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Short partner link. Records the visit, then hands the visitor to the normal
 * invite landing page so attribution keeps running through one engine.
 */
export async function GET(req: Request, { params }: { params: { code: string } }) {
  const code = decodeURIComponent(params.code || '').trim().slice(0, 40);
  const url = new URL(req.url);
  const target = new URL(code ? `/join/${encodeURIComponent(code)}` : '/', url.origin);

  if (code) {
    await recordClick(code, {
      path: url.searchParams.get('to')?.slice(0, 200) ?? null,
      ip: clientIp(req),
      ua: req.headers.get('user-agent') || undefined
    }).catch(() => null);
  }

  const res = NextResponse.redirect(target, 302);
  res.headers.set('Cache-Control', 'no-store');
  return res;
}
