/**
 * Who is asking, and what they may reach.
 *
 * Every ORACLE endpoint starts here. The audience comes from the account, and a
 * conversation belongs to the person who started it unless the reader holds
 * oversight (supervisor or above).
 */

import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { ApiError } from '@/lib/http';
import { hasPermission, permissionsFor, requirePermission, type Permission } from '@/lib/rbac';
import { resolveAudience } from './audience';
import type { OracleAudience } from './types';
import type { OracleViewerInput } from './context';

export type OracleActor = {
  user: Awaited<ReturnType<typeof requireUser>>;
  permissions: string[];
  audience: OracleAudience;
  viewer: OracleViewerInput;
};

export async function oracleActor(requestedAudience?: string | null): Promise<OracleActor> {
  const user = await requireUser();
  const { audience, permissions } = await resolveAudience(user, requestedAudience);

  const [staff, profile] = await Promise.all([
    prisma.staffMember
      .findUnique({ where: { userId: user.id }, select: { department: true } })
      .catch(() => null),
    prisma.profile
      .findUnique({ where: { userId: user.id }, select: { displayName: true } })
      .catch(() => null)
  ]);

  return {
    user,
    permissions,
    audience,
    viewer: {
      user: {
        id: user.id,
        username: user.username,
        role: user.role,
        isRoot: Boolean(user.isRoot),
        pointsBalance: user.pointsBalance
      },
      displayName: profile?.displayName ?? null,
      department: staff?.department ?? null,
      permissions
    }
  };
}

/** Staff-only surfaces (conversation review, analysis, monitoring). */
export async function requireOracleStaff(actor: OracleActor, permission?: Permission): Promise<void> {
  const isStaff = actor.user.role === 'STAFF' || Boolean(actor.user.isRoot) || actor.user.role === 'ROOT_ADMIN';
  if (!isStaff) throw new ApiError(403, 'الصفحة دي للموظفين فقط', 'ORACLE_STAFF_ONLY');
  if (permission) await requirePermission(actor.user, permission);
}

export function isOversight(actor: OracleActor): boolean {
  return hasPermission({ id: actor.user.id, role: actor.user.role, isRoot: Boolean(actor.user.isRoot), permissions: actor.permissions }, 'supervisor.read') || Boolean(actor.user.isRoot);
}

export async function loadConversationFor(
  actor: OracleActor,
  id: string
): Promise<{
  conversation: NonNullable<Awaited<ReturnType<typeof prisma.oracleConversation.findUnique>>>;
  messages: Awaited<ReturnType<typeof prisma.oracleMessage.findMany>>;
}> {
  const conversation = await prisma.oracleConversation.findUnique({ where: { id } });
  if (!conversation) throw new ApiError(404, 'المحادثة غير موجودة', 'ORACLE_CONVERSATION_NOT_FOUND');

  const owns = conversation.userId === actor.user.id;
  if (!owns && !isOversight(actor)) {
    throw new ApiError(403, 'المحادثة دي مش بتاعتك', 'ORACLE_CONVERSATION_FORBIDDEN');
  }

  const messages = await prisma.oracleMessage.findMany({
    where: { conversationId: id },
    orderBy: { createdAt: 'asc' },
    take: 300
  });

  return { conversation, messages };
}
