import { NextResponse, type NextRequest } from 'next/server';
import { jwtVerify } from 'jose';
import { LOCKDOWN } from '@/lib/lockdown';
import { isBlockedCrossSite } from '@/lib/csrf';
import { EMPTY_ROUTES_HIDDEN, isHiddenPath, isSportsPath } from '@/lib/feature-flags';
import { normalizeRoute } from '@/lib/command/route-key';
import { isApiPath, isPlayBlockedPath, resolveVariant } from '@/lib/app-variant';


const SPORTS_ENABLED = process.env.NEXT_PUBLIC_SPORTS_ENABLED === '1';

export const config = {
  // Every request except Next's static output and plain image/font assets. The
  // Play-build gate has to see page URLs, RSC payloads, API calls and the
  // /downloads files (the APK and its version manifest), so none of those are
  // excluded here.
  matcher: ['/((?!_next/static|_next/image|.*\\.(?:png|jpe?g|webp|avif|gif|svg|ico|woff2?|ttf)$).*)']
};

async function ownerRequest(req: NextRequest): Promise<boolean> {
  const token = req.cookies.get('fortress_session')?.value;
  const secret = process.env.AUTH_SECRET;
  if (!token || !secret || secret.length < 32) return false;
  try {
    const { payload } = await jwtVerify(token, new TextEncoder().encode(secret), { issuer: 'fortress-v3' });
    return Boolean(payload.isRoot) || payload.role === 'ROOT_ADMIN';
  } catch {
    return false;
  }
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // The platform lock (owner decision, 31 Dec): every visitor gets the
  // development screen and nothing else. Kareem's own session passes, and it
  // runs ahead of every page, RSC payload and API handler.
  // The sign-in route stays reachable so the owner can get back in if his
  // session expires; a visitor who signs in still lands on the same screen.
  // Registration is closed with everything else.
  const lockExempt =
    pathname === '/lockdown' ||
    pathname === '/favicon.ico' ||
    pathname === '/login' ||
    (pathname.startsWith('/api/auth/') && pathname !== '/api/auth/register');
  if (LOCKDOWN && !lockExempt) {
    if (!(await ownerRequest(req))) {
      if (pathname.startsWith('/api')) {
        return NextResponse.json(
          { ok: false, error: { message: 'The platform is under development', code: 'LOCKDOWN' } },
          { status: 503 }
        );
      }
      const headers = new Headers(req.headers);
      headers.set('x-fp-lock', '1');
      return NextResponse.rewrite(new URL('/lockdown', req.url), { request: { headers } });
    }
  }

  // The Google Play build: refuse the money and gambling surfaces before any
  // page or handler runs. Pages get the 404 page; API routes get a JSON 404.
  // This is the only enforcement point that a deep link, a typed URL or a
  // crafted fetch cannot walk around, because it runs ahead of both.
  if (resolveVariant(req.headers) === 'play' && isPlayBlockedPath(pathname)) {
    if (isApiPath(pathname)) {
      return NextResponse.json(
        { ok: false, error: { message: 'Not available in the Google Play build', code: 'PLAY_VARIANT_BLOCKED' } },
        { status: 404 }
      );
    }
    // Rewrite to a path that matches nothing so Next renders app/not-found.tsx
    // with a real 404 status instead of a soft 404.
    return NextResponse.rewrite(new URL('/__play-variant-blocked', req.url));
  }

  if (isBlockedCrossSite(req.method, pathname, req.headers.get('sec-fetch-site'))) {
    return NextResponse.json({ ok: false, error: { message: 'Cross-site request blocked', code: 'CROSS_SITE_BLOCKED' } }, { status: 403 });
  }
  // Sports section is disabled (owner decision, 2026-12-03). Render the root
  // not-found page with a real 404 status instead of a soft-404: rewrite to a
  // path that matches nothing so Next renders app/not-found.tsx with 404.
  // A route with nothing behind it answers 404 rather than showing a shell
  // with no content in it.
  if (EMPTY_ROUTES_HIDDEN && isHiddenPath(pathname)) {
    return NextResponse.rewrite(new URL('/__empty-route', req.url));
  }
  if (!SPORTS_ENABLED && isSportsPath(pathname)) {
    return NextResponse.rewrite(new URL('/__feature-disabled', req.url));
  }
  // Stamp the bucket key and the start time for the request log. The response
  // helpers read them back; nothing here touches the database.
  if (pathname.startsWith('/api/')) {
    const stamped = new Headers(req.headers);
    stamped.set('x-fortress-route', normalizeRoute(pathname));
    stamped.set('x-fortress-start', String(Date.now()));
    return NextResponse.next({ request: { headers: stamped } });
  }
  return NextResponse.next();
}

