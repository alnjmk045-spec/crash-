import bcrypt from 'bcryptjs';
import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';
import { createHash, randomBytes } from 'crypto';
import { prisma } from '@/lib/db';
import { ApiError } from '@/lib/http';
import { maskIp } from '@/lib/geo';
import type { ClubAgent } from '@prisma/client';

/**
 * Agents are a third, independent identity inside the Club: neither a platform
 * user nor a Club player. They get their own cookie, their own JWT issuer and
 * their own session table so an agent token can never act as a player and a
 * player token can never read agent commissions.
 */
export const CLUB_AGENT_COOKIE = 'fortress_club_agent_session';
const AGENT_TTL = Number(process.env.CLUB_AGENT_SESSION_TTL || 60 * 60 * 12);

function secret(): Uint8Array {
  const s = process.env.CLUB_AUTH_SECRET || process.env.AUTH_SECRET;
  if (!s || s.length < 32) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('CLUB_AUTH_SECRET (or AUTH_SECRET) must be at least 32 characters');
    }
    return new TextEncoder().encode('dev-only-club-secret-change-me-please-1234567890');
  }
  return new TextEncoder().encode(`${s}:fortress-club-agent`);
}

export type ClubAgentPayload = { sub: string; code: string; kind: 'club-agent' };

export function hashAgentPassword(plain: string) {
  return bcrypt.hash(plain, 12);
}

export function verifyAgentPassword(plain: string, hash: string) {
  return bcrypt.compare(plain, hash);
}

function hashToken(token: string) {
  return createHash('sha256').update(token).digest('hex');
}

export async function createAgentSession(agent: ClubAgent, req: Request) {
  const token = await new SignJWT({ sub: agent.id, code: agent.code, kind: 'club-agent' })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(Math.floor(Date.now() / 1000) + AGENT_TTL)
    .setIssuer('fortress-club-agent')
    .sign(secret());

  await prisma.clubAgentSession.create({
    data: {
      agentId: agent.id,
      tokenHash: hashToken(token),
      ipMasked: maskIp(req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || req.headers.get('x-real-ip')),
      userAgent: req.headers.get('user-agent')?.slice(0, 300) ?? null,
      expiresAt: new Date(Date.now() + AGENT_TTL * 1000)
    }
  });

  cookies().set(CLUB_AGENT_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/club',
    maxAge: AGENT_TTL
  });
  return token;
}

export async function readAgentToken(token: string): Promise<ClubAgentPayload | null> {
  try {
    const { payload } = await jwtVerify(token, secret(), { issuer: 'fortress-club-agent' });
    if (!payload.sub || payload.kind !== 'club-agent') return null;
    return { sub: String(payload.sub), code: String(payload.code || ''), kind: 'club-agent' };
  } catch {
    return null;
  }
}

export async function getClubAgent(): Promise<ClubAgent | null> {
  const token = cookies().get(CLUB_AGENT_COOKIE)?.value;
  if (!token) return null;
  const payload = await readAgentToken(token);
  if (!payload) return null;

  const session = await prisma.clubAgentSession.findUnique({ where: { tokenHash: hashToken(token) } });
  if (!session || session.agentId !== payload.sub || session.revokedAt || session.expiresAt < new Date()) return null;

  const agent = await prisma.clubAgent.findUnique({ where: { id: payload.sub } });
  if (!agent || agent.status !== 'ACTIVE') return null;
  return agent;
}

export async function requireClubAgent(): Promise<ClubAgent> {
  const agent = await getClubAgent();
  if (!agent) {
    throw new ApiError(401, 'دخول الوكلاء مطلوب / Agent sign-in required', 'CLUB_AGENT_UNAUTHENTICATED');
  }
  return agent;
}

export function clearAgentCookie() {
  cookies().set(CLUB_AGENT_COOKIE, '', { httpOnly: true, path: '/club', maxAge: 0 });
}

export async function revokeCurrentAgentSession() {
  const token = cookies().get(CLUB_AGENT_COOKIE)?.value;
  if (!token) return;
  await prisma.clubAgentSession.updateMany({
    where: { tokenHash: hashToken(token), revokedAt: null },
    data: { revokedAt: new Date() }
  });
}

export function generateAgentPassword() {
  return `AG-${randomBytes(9).toString('base64url')}`;
}
