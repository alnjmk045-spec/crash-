import { prisma } from '@/lib/db';

/**
 * Staff notifications.
 *
 * Deliberately a separate table from the member Notification: a leave decision
 * or a warning is staff business and must not surface in a member's app drawer.
 * Every notice names the page it belongs to, and a chat notice carries the
 * channel id so the reader re-checks access before anything is shown.
 */

export type StaffNoticeKind = 'leave' | 'task' | 'warning' | 'review' | 'chat' | 'system';

export type StaffNotice = {
  kind: StaffNoticeKind;
  title: string;
  body?: string | null;
  href?: string | null;
  channelId?: string | null;
};

export async function notifyStaff(userId: string, notice: StaffNotice) {
  return prisma.staffNotification.create({
    data: {
      userId,
      kind: notice.kind,
      title: notice.title,
      body: notice.body ?? null,
      href: notice.href ?? null,
      channelId: notice.channelId ?? null
    }
  });
}

/** One insert for a group of people; duplicates in the list are collapsed. */
export async function notifyMany(userIds: string[], notice: StaffNotice) {
  const unique = [...new Set(userIds)].filter(Boolean);
  if (unique.length === 0) return { count: 0 };
  return prisma.staffNotification.createMany({
    data: unique.map((userId) => ({
      userId,
      kind: notice.kind,
      title: notice.title,
      body: notice.body ?? null,
      href: notice.href ?? null,
      channelId: notice.channelId ?? null
    }))
  });
}

export async function unreadCount(userId: string): Promise<number> {
  return prisma.staffNotification.count({ where: { userId, readAt: null } });
}

export async function recentNotices(userId: string, take = 30) {
  return prisma.staffNotification.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
    take
  });
}

/** Mark the given notices read (or all unread when ids is empty). */
export async function markRead(userId: string, ids: string[] = []) {
  return prisma.staffNotification.updateMany({
    where: { userId, readAt: null, ...(ids.length ? { id: { in: ids } } : {}) },
    data: { readAt: new Date() }
  });
}
