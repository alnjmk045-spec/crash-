import { createHash } from 'crypto';
import { prisma } from './db';
import { ApiError } from './http';
import { hashIp } from './antifraud';
import { maskIp } from './geo';
import { normalizeCountry } from './countries';

/**
 * Login history + device management. We never store the raw session token —
 * only a SHA-256 hash — so a database leak cannot be replayed as a session.
 */

export function hashToken(token: string) {
  return createHash('sha256').update(token).digest('hex');
}

export async function recordLoginSession(input: {
  userId: string;
  token: string;
  userAgent?: string | null;
  ip?: string | null;
  country?: string | null;
}) {
  await prisma.loginSession
    .create({
      data: {
        userId: input.userId,
        tokenHash: hashToken(input.token),
        userAgent: input.userAgent?.slice(0, 300) ?? null,
        ipHash: input.ip ? hashIp(input.ip) : null,
        ipMasked: maskIp(input.ip),
        country: normalizeCountry(input.country)
      }
    })
    .catch(() => null);
}

export async function isSessionRevoked(token: string) {
  const row = await prisma.loginSession.findUnique({
    where: { tokenHash: hashToken(token) },
    select: { revokedAt: true }
  });
  return Boolean(row?.revokedAt);
}

export async function touchSession(token: string) {
  await prisma.loginSession
    .update({ where: { tokenHash: hashToken(token) }, data: { lastSeenAt: new Date() } })
    .catch(() => null);
}

export async function listSessions(userId: string, currentToken?: string) {
  const rows = await prisma.loginSession.findMany({
    where: { userId },
    orderBy: { lastSeenAt: 'desc' },
    take: 40,
    select: {
      id: true,
      userAgent: true,
      ipHash: true,
      ipMasked: true,
      country: true,
      createdAt: true,
      lastSeenAt: true,
      revokedAt: true,
      tokenHash: true
    }
  });
  const current = currentToken ? hashToken(currentToken) : null;
  return rows.map((r) => ({
    id: r.id,
    userAgent: r.userAgent,
    ipHash: r.ipHash,
    ipMasked: r.ipMasked,
    country: r.country,
    createdAt: r.createdAt,
    lastSeenAt: r.lastSeenAt,
    revokedAt: r.revokedAt,
    current: r.tokenHash === current
  }));
}

export async function revokeSession(userId: string, sessionId: string) {
  const row = await prisma.loginSession.findUnique({ where: { id: sessionId } });
  if (!row || row.userId !== userId) throw new ApiError(404, 'الجلسة غير موجودة', 'SESSION_NOT_FOUND');
  await prisma.loginSession.update({ where: { id: sessionId }, data: { revokedAt: new Date() } });
  return { revoked: true };
}

export async function revokeAllOtherSessions(userId: string, currentToken?: string) {
  const keep = currentToken ? hashToken(currentToken) : '';
  const res = await prisma.loginSession.updateMany({
    where: { userId, revokedAt: null, ...(keep ? { tokenHash: { not: keep } } : {}) },
    data: { revokedAt: new Date() }
  });
  return { revoked: res.count };
}
