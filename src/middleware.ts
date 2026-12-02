import { NextResponse, type NextRequest } from 'next/server';
import { isBlockedCrossSite } from '@/lib/csrf';

export const config = { matcher: '/api/:path*' };

export function middleware(req: NextRequest) {
  if (isBlockedCrossSite(req.method, req.nextUrl.pathname, req.headers.get('sec-fetch-site'))) {
    return NextResponse.json({ ok: false, error: { message: 'Cross-site request blocked', code: 'CROSS_SITE_BLOCKED' } }, { status: 403 });
  }
  return NextResponse.next();
}
