import bcrypt from 'bcryptjs';
import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';
import { createHash, randomBytes } from 'crypto';
import { prisma } from '@/lib/db';
import { ApiError } from '@/lib/http';
import { maskIp } from '@/lib/geo';
import type { ClubAccount } from '@prisma/client';

/**
 * The Club has its own session cookie and its own JWT issuer. A platform
 * session can never open a Club account and a Club session can never call a
 * platform API. That separation is the point of this module.
 */
export const CLUB_COOKIE = 'fortress_club_session';
const CLUB_TTL = Number(process.env.CLUB_SESSION_TTL || 60 * 60 * 24 * 7);

function secret(): Uint8Array {
  const s = process.env.CLUB_AUTH_SECRET || process.env.AUTH_SECRET;
  if (!s || s.length < 32) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('CLUB_AUTH_SECRET (or AUTH_SECRET) must be at least 32 characters');
    }
    return new TextEncoder().encode('dev-only-club-secret-change-me-please-1234567890');
  }
  return new TextEncoder().encode(`${s}:fortress-club`);
}

export type ClubSessionPayload = { sub: string; username: string; kind: 'club' };

export function hashClubPassword(plain: string) {
  return bcrypt.hash(plain, 12);
}

export function verifyClubPassword(plain: string, hash: string) {
  return bcrypt.compare(plain, hash);
}

export function hashToken(token: string) {
  return createHash('sha256').update(token).digest('hex');
}

export async function createClubSession(account: ClubAccount, req: Request) {
  const token = await new SignJWT({ sub: account.id, username: account.username, kind: 'club' })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(Math.floor(Date.now() / 1000) + CLUB_TTL)
    .setIssuer('fortress-club')
    .sign(secret());

  await prisma.clubSession.create({
    data: {
      accountId: account.id,
      tokenHash: hashToken(token),
      ipMasked: maskIp(req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || req.headers.get('x-real-ip')),
      userAgent: req.headers.get('user-agent')?.slice(0, 300) ?? null,
      expiresAt: new Date(Date.now() + CLUB_TTL * 1000)
    }
  });

  cookies().set(CLUB_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/club',
    maxAge: CLUB_TTL
  });
  return token;
}

export async function readClubSessionToken(token: string): Promise<ClubSessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, secret(), { issuer: 'fortress-club' });
    if (!payload.sub || payload.kind !== 'club') return null;
    return { sub: String(payload.sub), username: String(payload.username || ''), kind: 'club' };
  } catch {
    return null;
  }
}

export async function getClubAccount(): Promise<ClubAccount | null> {
  const token = cookies().get(CLUB_COOKIE)?.value;
  if (!token) return null;
  const payload = await readClubSessionToken(token);
  if (!payload) return null;

  const session = await prisma.clubSession.findUnique({ where: { tokenHash: hashToken(token) } });
  if (!session || session.accountId !== payload.sub || session.revokedAt || session.expiresAt < new Date()) return null;

  const account = await prisma.clubAccount.findUnique({ where: { id: payload.sub } });
  if (!account || account.status === 'CLOSED') return null;
  return account;
}

export async function requireClubAccount(): Promise<ClubAccount> {
  const account = await getClubAccount();
  if (!account) throw new ApiError(401, 'سجّل الدخول إلى الكازينو / Sign in to the Club', 'CLUB_UNAUTHENTICATED');
  if (account.status === 'SUSPENDED') throw new ApiError(403, 'الحساب موقوف / Account suspended', 'CLUB_SUSPENDED');
  return account;
}

export function clearClubCookie() {
  cookies().set(CLUB_COOKIE, '', { httpOnly: true, path: '/club', maxAge: 0 });
}

export async function revokeCurrentClubSession() {
  const token = cookies().get(CLUB_COOKIE)?.value;
  if (!token) return;
  await prisma.clubSession.updateMany({
    where: { tokenHash: hashToken(token), revokedAt: null },
    data: { revokedAt: new Date() }
  });
}

export function newClubIdempotencyKey(prefix = 'club') {
  return `${prefix}_${Date.now().toString(36)}_${randomBytes(9).toString('hex')}`;
}
