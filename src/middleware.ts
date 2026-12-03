import { NextResponse, type NextRequest } from 'next/server';
import { isBlockedCrossSite } from '@/lib/csrf';
import { isSportsPath } from '@/lib/feature-flags';

export const config = { matcher: ['/api/:path*', '/sports', '/sports/:path*'] };

const SPORTS_ENABLED = process.env.NEXT_PUBLIC_SPORTS_ENABLED === '1';

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (isBlockedCrossSite(req.method, pathname, req.headers.get('sec-fetch-site'))) {
    return NextResponse.json({ ok: false, error: { message: 'Cross-site request blocked', code: 'CROSS_SITE_BLOCKED' } }, { status: 403 });
  }
  // Sports section is disabled (owner decision, 2026-12-03). Render the root
  // not-found page with a real 404 status instead of a soft-404: rewrite to a
  // path that matches nothing so Next renders app/not-found.tsx with 404.
  if (!SPORTS_ENABLED && isSportsPath(pathname)) {
    return NextResponse.rewrite(new URL('/__feature-disabled', req.url));
  }
  return NextResponse.next();
}
