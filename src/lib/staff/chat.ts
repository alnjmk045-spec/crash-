import { prisma } from '@/lib/db';
import { canViewDepartmentBoard, type StaffActor } from './registry';

/**
 * FORTRESS STAFF — internal chat scoping.
 *
 * The whole point of this file is that channel access is decided here, from the
 * database, on every request. Nothing the client sends decides who may read a
 * channel, and a refusal is an error rather than an empty list, so a denial can
 * never look like "no messages yet".
 *
 * Three kinds:
 *   department — one per department key. Read: members of that department plus
 *                oversight. Write: members of that department (root too).
 *                Membership is DERIVED from StaffMember.department, so moving
 *                department ends the old channel at once.
 *   direct     — exactly two participants, rows in StaffChannelMember. Nobody
 *                else reads it, oversight included.
 *   announce   — everyone reads, only staff.manage posts, no replies needed.
 */

export type ChannelKind = 'department' | 'direct' | 'announce';

export type ChannelRow = {
  id: string;
  key: string;
  kind: string;
  department: string | null;
  titleAr: string;
  titleEn: string;
  active: boolean;
};

export type AccessDecision = {
  allowed: boolean;
  canPost: boolean;
  /** Why it was refused; null when allowed. */
  reason: 'not_found' | 'inactive' | 'not_member' | 'unknown_kind' | null;
  /** Plain-language note the channel header shows: who else can read this. */
  audience: 'members' | 'members_and_oversight' | 'participants' | 'everyone';
};

const DENY = (reason: AccessDecision['reason'], audience: AccessDecision['audience']): AccessDecision => ({
  allowed: false,
  canPost: false,
  reason,
  audience
});

/**
 * Pure decision function: given the channel, the actor and whether an explicit
 * membership row exists, decide read and write. Kept pure so the rules can be
 * tested without a database.
 */
export function channelAccess(channel: ChannelRow, actor: StaffActor, hasMembership: boolean): AccessDecision {
  if (!channel.active) return DENY('inactive', 'members');

  if (channel.kind === 'announce') {
    return { allowed: true, canPost: actor.isRoot || actor.permissions.includes('staff.manage'), reason: null, audience: 'everyone' };
  }

  if (channel.kind === 'department') {
    const department = channel.department;
    if (!department) return DENY('not_found', 'members');
    const canRead = canViewDepartmentBoard(actor, department);
    if (!canRead) return DENY('not_member', 'members');
    // Oversight reads every department channel; posting stays with the members
    // of that department so a supervisor cannot speak as another team.
    const isMember = actor.department === department;
    return {
      allowed: true,
      canPost: actor.isRoot || isMember,
      reason: null,
      audience: 'members_and_oversight'
    };
  }

  if (channel.kind === 'direct') {
    if (!hasMembership) return DENY('not_member', 'participants');
    return { allowed: true, canPost: true, reason: null, audience: 'participants' };
  }

  return DENY('unknown_kind', 'members');
}

export class ChatError extends Error {
  status: number;
  code: string;
  constructor(status: number, message: string, code: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

/**
 * Resolve a channel and this actor's access to it, or throw the refusal.
 * The caller passes the actor's own user id explicitly: the staff rules module
 * deliberately does not carry it, and a chat function must never guess who is
 * asking.
 */
export async function assertChannelAccess(
  actor: StaffActor,
  actorUserId: string,
  channelId: string
): Promise<{ channel: ChannelRow; decision: AccessDecision }> {
  const channel = await prisma.staffChannel.findUnique({
    where: { id: channelId },
    select: { id: true, key: true, kind: true, department: true, titleAr: true, titleEn: true, active: true }
  });
  if (!channel) throw new ChatError(404, 'القناة غير موجودة', 'CHANNEL_NOT_FOUND');

  const hasMembership =
    channel.kind === 'direct' && actorUserId
      ? Boolean(
          await prisma.staffChannelMember.findFirst({
            where: { channelId: channel.id, userId: actorUserId },
            select: { id: true }
          })
        )
      : false;

  const decision = channelAccess(channel, actor, hasMembership);
  if (!decision.allowed) throw new ChatError(403, 'لا تملك صلاحية الوصول لهذه القناة', 'CHANNEL_FORBIDDEN');
  return { channel, decision };
}

/** The channels this person may open, newest activity first. */
export async function listChannels(actor: StaffActor, userId: string) {
  const [departments, announcements, memberships] = await Promise.all([
    prisma.staffChannel.findMany({
      where: { kind: 'department', active: true },
      orderBy: { department: 'asc' },
      select: { id: true, key: true, kind: true, department: true, titleAr: true, titleEn: true, active: true }
    }),
    prisma.staffChannel.findMany({
      where: { kind: 'announce', active: true },
      select: { id: true, key: true, kind: true, department: true, titleAr: true, titleEn: true, active: true }
    }),
    userId
      ? prisma.staffChannelMember.findMany({
          where: { userId, channel: { active: true } },
          select: { channel: { select: { id: true, key: true, kind: true, department: true, titleAr: true, titleEn: true, active: true } } }
        })
      : Promise.resolve([])
  ]);

  const visible = departments.filter((c) => channelAccess(c, actor, false).allowed);
  const directs = memberships.map((m) => m.channel).filter((c) => channelAccess(c, actor, true).allowed);
  return [...announcements, ...visible, ...directs];
}

/** Deterministic key for a two-person channel, so a DM is created once. */
export function dmKey(a: string, b: string): string {
  return `dm:${[a, b].sort().join(':')}`;
}

/**
 * Open (or reuse) a direct channel with another staff member. Refuses anyone
 * who is not an active staff account, so a DM cannot be used to reach a member.
 */
export async function openDirectChannel(actorUserIdValue: string, otherUserId: string) {
  if (actorUserIdValue === otherUserId) throw new ChatError(422, 'لا يمكن فتح محادثة مع نفسك', 'SELF_DM');

  const targets = await prisma.staffMember.findMany({
    where: { userId: { in: [actorUserIdValue, otherUserId] }, active: true },
    select: { userId: true, user: { select: { username: true, profile: { select: { displayName: true } } } } }
  });
  if (targets.length !== 2) throw new ChatError(403, 'المحادثة متاحة بين موظفين نشطين فقط', 'NOT_STAFF');

  const key = dmKey(actorUserIdValue, otherUserId);
  const existing = await prisma.staffChannel.findUnique({ where: { key } });
  if (existing) return existing;

  const other = targets.find((t) => t.userId === otherUserId)!;
  return prisma.staffChannel.create({
    data: {
      key,
      kind: 'direct',
      department: null,
      titleAr: other.user.profile?.displayName || other.user.username,
      titleEn: other.user.profile?.displayName || other.user.username,
      members: { create: [{ userId: actorUserIdValue }, { userId: otherUserId }] }
    }
  });
}

/** Messages in a channel, oldest first, capped. Access must be checked first. */
export async function channelMessages(channelId: string, take = 100) {
  return prisma.staffMessage.findMany({
    where: { channelId },
    orderBy: { createdAt: 'asc' },
    take,
    select: {
      id: true,
      body: true,
      deletedAt: true,
      createdAt: true,
      author: { select: { id: true, username: true, profile: { select: { displayName: true, avatarUrl: true } } } }
    }
  });
}
