import { prisma } from '../db';
import { ApiError } from '../http';
import { hashPart } from '../partners';

/**
 * Partner invite codes.
 *
 * The partner's account code is the permanent link. An invite code is an extra
 * handle under the same account, so a partner can tell channels apart and
 * retire a code that leaked without changing the account's own link.
 *
 * Codes are validated here and nowhere else, so the API, the page and the
 * redirect all agree on what a usable code looks like.
 */

/** Codes nobody may take: they collide with platform paths or read as staff. */
export const RESERVED_CODES = [
  'ADMIN',
  'API',
  'JOIN',
  'LOGIN',
  'REGISTER',
  'R',
  'STORE',
  'CLUB',
  'GAMES',
  'FORTRESS',
  'SUPPORT',
  'OFFICIAL',
  'ROOT',
  'STAFF'
] as const;

export const MIN_CODE_LENGTH = 4;
export const MAX_CODE_LENGTH = 16;

/** Uppercases and strips the characters people type by accident. */
export function normalizeCode(raw: string): string {
  return raw
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '')
    .replace(/[^A-Z0-9-]/g, '');
}

export type CodeCheck = { ok: true; code: string } | { ok: false; reason: string };

/** Validates a code a partner wants. Returns the normalized code or a reason. */
export function validateInviteCode(raw: string): CodeCheck {
  const code = normalizeCode(raw);
  if (code.length < MIN_CODE_LENGTH) {
    return { ok: false, reason: `الكود لازم يكون ${MIN_CODE_LENGTH} حروف على الأقل.` };
  }
  if (code.length > MAX_CODE_LENGTH) {
    return { ok: false, reason: `الكود أقصى حاجة ${MAX_CODE_LENGTH} حرف.` };
  }
  if (!/^[A-Z0-9-]+$/.test(code)) {
    return { ok: false, reason: 'الكود بيقبل حروف إنجليزي وأرقام وشرطة بس.' };
  }
  if (code.startsWith('-') || code.endsWith('-')) {
    return { ok: false, reason: 'الكود مش يبدأ ولا ينتهي بشرطة.' };
  }
  if ((RESERVED_CODES as readonly string[]).includes(code)) {
    return { ok: false, reason: 'الكود ده محجوز للمنصة.' };
  }
  return { ok: true, code };
}

/** True when the code is free on both the account table and the invite table. */
export async function isCodeFree(code: string): Promise<boolean> {
  const [partner, invite] = await Promise.all([
    prisma.partner.findUnique({ where: { code }, select: { id: true } }),
    prisma.partnerInviteCode.findUnique({ where: { code }, select: { id: true } })
  ]);
  return !partner && !invite;
}

/** Creates an invite code for a partner. Refuses a taken or invalid code. */
export async function createInviteCode(partnerId: string, raw: string, label?: string) {
  const check = validateInviteCode(raw);
  if (!check.ok) throw new ApiError(400, check.reason, 'INVALID_CODE');
  if (!(await isCodeFree(check.code))) {
    throw new ApiError(409, 'الكود ده مستخدم، جرّب واحد تاني.', 'CODE_TAKEN');
  }
  return prisma.partnerInviteCode.create({
    data: { partnerId, code: check.code, label: label?.trim().slice(0, 60) || null }
  });
}

/** The partner's codes, newest first, plus a click count for each. */
export async function listInviteCodes(partnerId: string) {
  const codes = await prisma.partnerInviteCode.findMany({
    where: { partnerId },
    orderBy: { createdAt: 'desc' },
    take: 50
  });
  if (codes.length === 0) return [];
  const counts = await prisma.partnerClick.groupBy({
    by: ['code'],
    where: { partnerId, code: { in: codes.map((c) => c.code) } },
    _count: { _all: true }
  });
  const byCode = new Map(counts.map((row) => [row.code, row._count._all]));
  return codes.map((c) => ({ ...c, clicks: byCode.get(c.code) ?? 0 }));
}

/** Turns a code off. The row stays, so its history keeps its meaning. */
export async function disableInviteCode(partnerId: string, id: string) {
  const row = await prisma.partnerInviteCode.findFirst({ where: { id, partnerId } });
  if (!row) throw new ApiError(404, 'الكود مش موجود.', 'CODE_NOT_FOUND');
  return prisma.partnerInviteCode.update({ where: { id: row.id }, data: { active: false } });
}

export type ResolvedCode = { partnerId: string; code: string; via: 'account' | 'invite' };

/**
 * Resolves any shareable code to a live partner: the account's own code first,
 * then an active invite code. A suspended partner resolves to null, so their
 * links stop counting without deleting anything.
 */
export async function resolvePartnerCode(raw: string): Promise<ResolvedCode | null> {
  const code = normalizeCode(raw);
  if (!code) return null;

  const partner = await prisma.partner.findUnique({
    where: { code },
    select: { id: true, status: true }
  });
  if (partner && partner.status === 'ACTIVE') {
    return { partnerId: partner.id, code, via: 'account' };
  }

  const invite = await prisma.partnerInviteCode.findUnique({
    where: { code },
    select: { id: true, partnerId: true, active: true, partner: { select: { status: true } } }
  });
  if (invite && invite.active && invite.partner.status === 'ACTIVE') {
    return { partnerId: invite.partnerId, code, via: 'invite' };
  }
  return null;
}

/** Records a landing against a resolved partner, including invite-code usage. */
export async function recordResolvedClick(
  resolved: ResolvedCode,
  meta: { path?: string | null; ip?: string | null; ua?: string | null }
) {
  const click = await prisma.partnerClick.create({
    data: {
      partnerId: resolved.partnerId,
      code: resolved.code,
      path: meta.path?.slice(0, 200) ?? null,
      ipHash: hashPart(meta.ip),
      uaHash: hashPart(meta.ua)
    }
  });
  if (resolved.via === 'invite') {
    await prisma.partnerInviteCode.updateMany({
      where: { partnerId: resolved.partnerId, code: resolved.code },
      data: { uses: { increment: 1 }, lastUsedAt: new Date() }
    });
  }
  return click;
}
