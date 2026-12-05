import bcrypt from 'bcryptjs';
import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';
import { prisma } from './db';
import { ApiError } from './http';
import type { Role, User } from '@prisma/client';
import { isSessionRevoked } from './sessions';
import { shiftGate, staffRequireShift } from './shift';

export const SESSION_COOKIE = 'fortress_session';
const SESSION_TTL = Number(process.env.SESSION_TTL || 60 * 60 * 24 * 7);

function secret(): Uint8Array {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 32) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('AUTH_SECRET must be set to at least 32 characters');
    }
    return new TextEncoder().encode('dev-only-insecure-secret-change-me-please-1234567890');
  }
  return new TextEncoder().encode(s);
}

export type SessionPayload = {
  sub: string;
  username: string;
  role: Role;
  isRoot: boolean;
};

export async function hashPassword(plain: string) {
  return bcrypt.hash(plain, 12);
}

export async function verifyPassword(plain: string, hash: string) {
  return bcrypt.compare(plain, hash);
}

export async function createSessionToken(payload: SessionPayload) {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(Math.floor(Date.now() / 1000) + SESSION_TTL)
    .setIssuer('fortress-v3')
    .sign(secret());
}

export async function readSessionToken(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, secret(), { issuer: 'fortress-v3' });
    if (!payload.sub) return null;
    return {
      sub: payload.sub,
      username: String(payload.username || ''),
      role: payload.role as Role,
      isRoot: Boolean(payload.isRoot)
    };
  } catch {
    return null;
  }
}

export async function setSessionCookie(token: string) {
  cookies().set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_TTL
  });
}

export function clearSessionCookie() {
  cookies().set(SESSION_COOKIE, '', { httpOnly: true, path: '/', maxAge: 0 });
}

export type SafeUser = Omit<User, 'passwordHash' | 'totpSecretEnc' | 'totpBackupHashes' | 'totpLastStep'> & {
  passwordHash?: never;
};

export function toSafeUser(u: User): SafeUser {
  const {
    passwordHash: _ignored,
    totpSecretEnc: _s,
    totpBackupHashes: _b,
    totpLastStep: _l,
    ...rest
  } = u;
  return rest;
}

/** Returns the authenticated user or null (never throws). */
export async function getCurrentUser(): Promise<User | null> {
  const token = cookies().get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const payload = await readSessionToken(token);
  if (!payload) return null;
  // Device management: a revoked session row invalidates the cookie immediately.
  if (await isSessionRevoked(token)) return null;
  const user = await prisma.user.findUnique({ where: { id: payload.sub } });
  if (!user || user.status !== 'ACTIVE') return null;
  return user;
}

/** Throws 401 when not authenticated. */
export async function requireUser(): Promise<User> {
  const user = await getCurrentUser();
  if (!user) throw new ApiError(401, 'يجب تسجيل الدخول / Authentication required', 'UNAUTHENTICATED');
  return user;
}

/** Throws 403 when the account is not staff/root. */
export async function requireStaff(): Promise<User> {
  const user = await requireUser();
  if (user.role !== 'STAFF' && user.role !== 'ROOT_ADMIN' && !user.isRoot) {
    throw new ApiError(403, 'صلاحيات غير كافية / Forbidden', 'FORBIDDEN');
  }
  // An inactive staff row means the account is off the team. This is checked
  // here, at the single gate every admin request passes through, so the
  // endpoints whose only guard is requireStaff() refuse it too - and it comes
  // before the 2FA and shift checks so an off-boarded account gets the true
  // reason instead of a misleading one about its authenticator.
  if (user.role === 'STAFF' && !user.isRoot) {
    const staff = await prisma.staffMember.findUnique({ where: { userId: user.id }, select: { active: true } });
    if (staff && !staff.active) {
      throw new ApiError(403, 'حسابك الإداري موقوف / Your staff account is inactive', 'STAFF_INACTIVE');
    }
  }
  // Mandatory 2FA for every admin/staff account. Set ADMIN_2FA_REQUIRED=false to switch off in an emergency.
  if (process.env.ADMIN_2FA_REQUIRED !== 'false' && !user.totpEnabled) {
    throw new ApiError(
      403,
      'يجب تفعيل المصادقة الثنائية لحساب الإدارة أولاً من صفحة الأمان / Admin accounts must enable 2FA first',
      'ADMIN_2FA_REQUIRED'
    );
  }
  // Working-hours enforcement (owner decision, 2026-12-03): a staff account
  // with an active shift can only use the panel inside its scheduled window
  // (Africa/Cairo). Root is exempt; accounts without a shift are unrestricted.
  if (user.role === 'STAFF' && !user.isRoot) {
    const shift = await prisma.staffShift.findUnique({ where: { userId: user.id } });
    const gate = shiftGate(shift, staffRequireShift());
    if (gate === 'outside') {
      throw new ApiError(403, 'خارج مواعيد العمل المجدولة لحسابك / Outside your scheduled working hours', 'OUTSIDE_SHIFT');
    }
    if (gate === 'no_shift') {
      throw new ApiError(403, 'لا توجد مواعيد عمل مسجلة لحسابك، تواصل مع المشرف / No working hours are set for your account', 'NO_SHIFT');
    }
  }
  return user;
}
