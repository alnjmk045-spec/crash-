import type { NotificationType } from '@prisma/client';
import { prisma } from './db';
import { notify, telegramAdminAlert } from './notify';
import { SITE_URL } from './site';
import { inShiftStaffIds, reachableStaffIds } from './shift';
import type { Permission } from './rbac';

/**
 * Central "tell the admins" pipeline.
 *
 * Every sensitive event on the platform (withdrawal request, support ticket,
 * report, verification request, creator application, campaign submission, new
 * video, new signup) funnels through `alertAdmins` so that:
 *
 *   1. the root owner ALWAYS receives an in-app notification — no event can
 *      slip past them, even when no staff member holds the matching permission;
 *   2. staff members who hold the relevant permission also receive it;
 *   3. the configured Telegram admin chat gets one formatted message.
 *
 * The function never throws: a notification problem must never break the
 * business action that triggered it.
 */

export type AlertKind =
  | 'PAYOUT'
  | 'TICKET'
  | 'TICKET_REPLY'
  | 'REPORT'
  | 'VERIFICATION'
  | 'CREATOR'
  | 'CAMPAIGN'
  | 'VIDEO'
  | 'SIGNUP'
  | 'SYSTEM';

type KindMeta = {
  /** NotificationType used for the in-app record. */
  type: NotificationType;
  /** Emoji used in the Telegram headline. */
  icon: string;
  /** Arabic label used in the Telegram headline. */
  label: string;
  /** Where the admin should land when tapping the notification. */
  link: string;
  /** Permission that grants access to the target screen. */
  permission?: Permission;
  /** Financial events get a louder Telegram message. */
  urgent?: boolean;
};

const KIND_META: Record<AlertKind, KindMeta> = {
  PAYOUT: { type: 'EARNINGS', icon: '💰', label: 'طلب سحب جديد', link: '/admin/payouts', permission: 'payouts.review', urgent: true },
  TICKET: { type: 'SUPPORT', icon: '🎫', label: 'تذكرة دعم جديدة', link: '/admin/tickets', permission: 'support.read' },
  TICKET_REPLY: { type: 'SUPPORT', icon: '💬', label: 'رد جديد من مستخدم على تذكرة', link: '/admin/tickets', permission: 'support.read' },
  REPORT: { type: 'SYSTEM', icon: '🚩', label: 'بلاغ جديد', link: '/admin/reports', permission: 'reports.read' },
  VERIFICATION: { type: 'SYSTEM', icon: '✔️', label: 'طلب توثيق حساب', link: '/admin/verifications', permission: 'users.write' },
  CREATOR: { type: 'SYSTEM', icon: '🎬', label: 'انضمام لبرنامج صنّاع المحتوى', link: '/admin/users', permission: 'creators.read' },
  CAMPAIGN: { type: 'CAMPAIGN', icon: '📣', label: 'حملة إعلانية بانتظار المراجعة', link: '/admin/campaigns', permission: 'ads.review' },
  VIDEO: { type: 'VIDEO_STATUS', icon: '🎥', label: 'فيديو جديد على المنصة', link: '/admin/videos', permission: 'videos.read' },
  SIGNUP: { type: 'SYSTEM', icon: '👤', label: 'عضو جديد', link: '/admin/users', permission: 'users.read' },
  SYSTEM: { type: 'SYSTEM', icon: '🔔', label: 'تنبيه إداري', link: '/admin' }
};

/** Support-desk events respect presence + shifts (owner decision, 2026-12-03). */
const SUPPORT_KINDS: AlertKind[] = ['TICKET', 'TICKET_REPLY'];

/**
 * Everyone who should hear about an event: the root owner(s) plus any active
 * staff member holding the matching permission.
 */
async function adminRecipientIds(permission?: Permission): Promise<{ rootIds: string[]; staffIds: string[] }> {
  const roots = await prisma.user.findMany({
    where: { status: 'ACTIVE', OR: [{ isRoot: true }, { role: 'ROOT_ADMIN' }] },
    select: { id: true }
  });

  const staffIds: string[] = [];
  if (permission) {
    const staff = await prisma.staffMember.findMany({
      where: { active: true, permissions: { has: permission } },
      select: { userId: true }
    });
    for (const s of staff) staffIds.push(s.userId);
  }

  return { rootIds: roots.map((r) => r.id), staffIds };
}

export type AlertInput = {
  kind: AlertKind;
  /** Short headline, e.g. "طلب سحب جديد من @omar — 250.00 ج.م". */
  title: string;
  /** Optional detail lines. */
  body?: string;
  /** Override the default destination screen. */
  link?: string;
  /** Override the default permission. */
  permission?: Permission;
  /** Users who should NOT be notified (usually the actor themselves). */
  excludeUserIds?: string[];
  /** Skip the Telegram message (in-app only). */
  silent?: boolean;
};

/**
 * Fan out one admin alert to the owner + relevant staff, in-app and on
 * Telegram. Returns how many in-app notifications were created.
 */
export async function alertAdmins(input: AlertInput): Promise<number> {
  const meta = KIND_META[input.kind] ?? KIND_META.SYSTEM;
  const link = input.link ?? meta.link;
  const permission = input.permission ?? meta.permission;

  let recipients: string[] = [];
  try {
    const { rootIds, staffIds } = await adminRecipientIds(permission);
    let staff = staffIds;
    // Owner decision, 2026-12-03: outside their scheduled hours a staff
    // account receives NO staff-side notifications at all, for any event
    // kind. The root owner always receives, so nothing can vanish.
    try {
      const inShift = await inShiftStaffIds(staffIds);
      staff = staffIds.filter((id) => inShift.has(id));
    } catch {
      /* shift check failed: keep the staff list as-is */
    }
    if (SUPPORT_KINDS.includes(input.kind)) {
      // Support additionally requires being online right now.
      try {
        const reachable = await reachableStaffIds(staff);
        staff = staff.filter((id) => reachable.has(id));
      } catch {
        /* availability check failed: keep the staff list as-is */
      }
    }
    recipients = Array.from(new Set([...rootIds, ...staff]));
  } catch {
    return 0;
  }

  const excluded = new Set(input.excludeUserIds ?? []);
  recipients = recipients.filter((id) => !excluded.has(id));
  if (recipients.length === 0) return 0;

  const results = await Promise.allSettled(
    recipients.map((userId) =>
      notify({
        userId,
        type: meta.type,
        title: input.title,
        body: input.body,
        link
      })
    )
  );

  const created = results.filter((r) => r.status === 'fulfilled').length;

  if (!input.silent) {
    const lines = [`${meta.icon} <b>${escapeHtml(meta.label)}</b>`, escapeHtml(input.title)];
    if (input.body) lines.push(escapeHtml(input.body));
    lines.push(`${SITE_URL}${link}`);
    void telegramAdminAlert(lines.join('\n')).catch(() => null);
  }

  return created;
}

function escapeHtml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/** Format a cents amount as a readable EGP string for alert bodies. */
export function egp(cents: number): string {
  return `${(cents / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ج.م`;
}
