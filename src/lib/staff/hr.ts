import { z } from 'zod';
import type { StaffActor } from './registry';

/**
 * FORTRESS STAFF — people and work rules.
 *
 * The vocabularies live here and are pinned by tests. The database stores them
 * as strings (see prisma/schema.prisma), so this file is the one place that
 * decides what a status may be.
 */

export const LEAVE_KINDS = ['annual', 'sick', 'unpaid', 'emergency'] as const;
export type LeaveKind = (typeof LEAVE_KINDS)[number];

export const LEAVE_STATUSES = ['pending', 'approved', 'rejected', 'cancelled'] as const;
export type LeaveStatus = (typeof LEAVE_STATUSES)[number];

export const WARNING_SEVERITIES = ['notice', 'warning', 'final'] as const;
export type WarningSeverity = (typeof WARNING_SEVERITIES)[number];

export const PROMOTION_STATUSES = ['proposed', 'approved', 'applied', 'cancelled'] as const;
export type PromotionStatus = (typeof PROMOTION_STATUSES)[number];

export const REVIEW_STATUSES = ['draft', 'shared', 'acknowledged'] as const;
export type ReviewStatus = (typeof REVIEW_STATUSES)[number];

export const TASK_STATUSES = ['open', 'in_progress', 'blocked', 'done', 'cancelled'] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

export const TASK_PRIORITIES = ['low', 'normal', 'high', 'urgent'] as const;
export type TaskPriority = (typeof TASK_PRIORITIES)[number];

const dateKey = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'تاريخ غير صالح');

export const leaveRequestSchema = z
  .object({
    kind: z.enum(LEAVE_KINDS),
    startDate: dateKey,
    endDate: dateKey,
    reason: z.string().trim().min(5, 'اكتب سببًا قصيرًا للإجازة').max(600)
  })
  .refine((v) => v.endDate >= v.startDate, { message: 'تاريخ النهاية قبل البداية', path: ['endDate'] })
  .refine((v) => leaveDays(v.startDate, v.endDate) <= 60, { message: 'أقصى مدة للطلب 60 يومًا', path: ['endDate'] });

export const leaveDecisionSchema = z.object({
  id: z.string().min(1),
  decision: z.enum(['approved', 'rejected']),
  note: z.string().trim().max(600).optional().nullable()
});

export const warningSchema = z.object({
  userId: z.string().min(1),
  severity: z.enum(WARNING_SEVERITIES),
  reason: z.string().trim().min(10, 'اكتب سببًا واضحًا لا يقل عن 10 أحرف').max(1000)
});

export const promotionSchema = z.object({
  userId: z.string().min(1),
  toTitle: z.string().trim().min(2).max(120),
  toDepartment: z.string().min(1),
  effectiveDate: dateKey,
  note: z.string().trim().max(600).optional().nullable()
});

export const promotionActionSchema = z.object({
  id: z.string().min(1),
  action: z.enum(['approve', 'apply', 'cancel'])
});

const score = z.number().int().min(1, 'التقييم من 1 إلى 5').max(5, 'التقييم من 1 إلى 5');

export const reviewSchema = z.object({
  userId: z.string().min(1),
  periodStart: dateKey,
  periodEnd: dateKey,
  quality: score.optional().nullable(),
  punctuality: score.optional().nullable(),
  teamwork: score.optional().nullable(),
  initiative: score.optional().nullable(),
  overall: score.optional().nullable(),
  strengths: z.string().trim().max(1500).optional().nullable(),
  improvements: z.string().trim().max(1500).optional().nullable(),
  goals: z.string().trim().max(1500).optional().nullable()
});

export const reviewActionSchema = z.object({
  id: z.string().min(1),
  action: z.enum(['share', 'acknowledge'])
});

export const taskSchema = z.object({
  title: z.string().trim().min(3, 'عنوان المهمة قصير جدًا').max(200),
  description: z.string().trim().max(2000).optional().nullable(),
  assigneeId: z.string().min(1),
  priority: z.enum(TASK_PRIORITIES).default('normal'),
  dueDate: dateKey.optional().nullable()
});

export const taskUpdateSchema = z.object({
  id: z.string().min(1),
  status: z.enum(TASK_STATUSES)
});

/** Inclusive day count between two YYYY-MM-DD keys (UTC arithmetic, no clock drift). */
export function leaveDays(startDate: string, endDate: string): number {
  const start = Date.parse(`${startDate}T00:00:00Z`);
  const end = Date.parse(`${endDate}T00:00:00Z`);
  if (Number.isNaN(start) || Number.isNaN(end) || end < start) return 0;
  return Math.round((end - start) / 86_400_000) + 1;
}

/** Two date ranges share a day. Used to warn about overlapping requests, not to block them. */
export function rangesOverlap(a: { startDate: string; endDate: string }, b: { startDate: string; endDate: string }): boolean {
  return a.startDate <= b.endDate && b.startDate <= a.endDate;
}

/**
 * Who may decide a leave request: someone who reviews people, never the person
 * who asked. An approved request is a record the requester cannot write for
 * themselves, so self-approval is refused even for root.
 */
export function canDecideLeave(actor: StaffActor, actorUserId: string, request: { userId: string; status: string }, reviewer: boolean): boolean {
  if (request.status !== 'pending') return false;
  if (request.userId === actorUserId) return false;
  return reviewer || actor.isRoot;
}

export function canCancelLeave(actorUserId: string, request: { userId: string; status: string }): boolean {
  return request.userId === actorUserId && request.status === 'pending';
}

/**
 * Warnings: issued by reviewers, never about yourself, and never silently — the
 * person always sees the record on their own profile.
 */
export function canIssueWarning(actor: StaffActor, actorUserId: string, targetUserId: string, reviewer: boolean): boolean {
  if (actorUserId === targetUserId) return false;
  return reviewer || actor.isRoot;
}

export function canReviewPerson(actor: StaffActor, actorUserId: string, targetUserId: string, reviewer: boolean): boolean {
  if (actorUserId === targetUserId) return false;
  return reviewer || actor.isRoot;
}

/** Applying a promotion changes the StaffMember row, so it needs the heavier permission. */
export function canApplyPromotion(actor: StaffActor, manager: boolean): boolean {
  return manager || actor.isRoot;
}

/** A task may be created for anyone in a department the actor can open. */
export function canAssignTask(actor: StaffActor, department: string, boardAccess: boolean): boolean {
  return boardAccess || actor.isRoot;
}

/** Only the assignee moves their own task; a manager may close a stale one. */
export function canMoveTask(actorUserId: string, task: { assigneeId: string }, manager: boolean): boolean {
  return task.assigneeId === actorUserId || manager;
}

/** A review is visible to its subject once it is shared, and to its author always. */
export function reviewVisibleTo(viewerUserId: string, review: { userId: string; reviewerId: string; status: string }, reviewer: boolean): boolean {
  if (viewerUserId === review.reviewerId) return true;
  if (viewerUserId === review.userId) return review.status !== 'draft';
  return reviewer;
}

/** Weighted overall from the four scores, rounded; null when nothing was scored. */
export function overallFromScores(s: {
  quality?: number | null;
  punctuality?: number | null;
  teamwork?: number | null;
  initiative?: number | null;
}): number | null {
  const vals = [s.quality, s.punctuality, s.teamwork, s.initiative].filter((v): v is number => typeof v === 'number');
  if (vals.length === 0) return null;
  return Math.round(vals.reduce((a, b) => a + b, 0) / vals.length);
}

export const LEAVE_KIND_LABEL: Record<LeaveKind, { ar: string; en: string }> = {
  annual: { ar: 'سنوية', en: 'Annual' },
  sick: { ar: 'مرضية', en: 'Sick' },
  unpaid: { ar: 'بدون راتب', en: 'Unpaid' },
  emergency: { ar: 'طارئة', en: 'Emergency' }
};

export const LEAVE_STATUS_LABEL: Record<LeaveStatus, { ar: string; en: string }> = {
  pending: { ar: 'قيد المراجعة', en: 'Pending' },
  approved: { ar: 'موافق عليها', en: 'Approved' },
  rejected: { ar: 'مرفوضة', en: 'Rejected' },
  cancelled: { ar: 'ملغاة', en: 'Cancelled' }
};

export const SEVERITY_LABEL: Record<WarningSeverity, { ar: string; en: string }> = {
  notice: { ar: 'تنبيه', en: 'Notice' },
  warning: { ar: 'إنذار', en: 'Warning' },
  final: { ar: 'إنذار أخير', en: 'Final warning' }
};

export const TASK_STATUS_LABEL: Record<TaskStatus, { ar: string; en: string }> = {
  open: { ar: 'مفتوحة', en: 'Open' },
  in_progress: { ar: 'قيد التنفيذ', en: 'In progress' },
  blocked: { ar: 'متعطلة', en: 'Blocked' },
  done: { ar: 'منتهية', en: 'Done' },
  cancelled: { ar: 'ملغاة', en: 'Cancelled' }
};

export const TASK_PRIORITY_LABEL: Record<TaskPriority, { ar: string; en: string }> = {
  low: { ar: 'منخفضة', en: 'Low' },
  normal: { ar: 'عادية', en: 'Normal' },
  high: { ar: 'عالية', en: 'High' },
  urgent: { ar: 'عاجلة', en: 'Urgent' }
};

export const REVIEW_STATUS_LABEL: Record<ReviewStatus, { ar: string; en: string }> = {
  draft: { ar: 'مسودة', en: 'Draft' },
  shared: { ar: 'تم مشاركتها', en: 'Shared' },
  acknowledged: { ar: 'تم الاطلاع', en: 'Acknowledged' }
};
