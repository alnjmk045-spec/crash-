import type { AuditAction, Prisma } from '@prisma/client';
import { prisma } from './db';
import { hashIp } from './antifraud';

/** Append-only audit trail for every sensitive action. */
export async function audit(args: {
  actorId?: string | null;
  action: AuditAction;
  targetType?: string;
  targetId?: string;
  metadata?: Prisma.InputJsonValue;
  ip?: string;
}) {
  try {
    await prisma.auditLog.create({
      data: {
        actorId: args.actorId ?? null,
        action: args.action,
        targetType: args.targetType,
        targetId: args.targetId,
        metadata: args.metadata,
        ipHash: args.ip ? hashIp(args.ip) : undefined
      }
    });
  } catch (e) {
    // Never break the main operation because of logging.
    console.error('[audit] failed', e);
  }
}
