import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';

type Tx = Prisma.TransactionClient | typeof prisma;

/**
 * Append-only Club audit trail. Nothing in the UI can edit or delete these
 * rows. Staff actions, deposits, withdrawals, agent changes and game
 * configuration changes all land here.
 */
export async function clubAudit(
  db: Tx,
  input: {
    actorType: 'ACCOUNT' | 'AGENT' | 'ADMIN' | 'SYSTEM';
    actorId?: string | null;
    action: string;
    targetType?: string;
    targetId?: string;
    meta?: Prisma.InputJsonValue;
  }
) {
  return db.clubAuditLog.create({
    data: {
      actorType: input.actorType,
      actorId: input.actorId ?? null,
      action: input.action,
      targetType: input.targetType,
      targetId: input.targetId,
      meta: input.meta
    }
  });
}
