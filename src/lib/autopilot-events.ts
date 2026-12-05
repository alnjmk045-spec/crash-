import { prisma } from '@/lib/db';

/**
 * Event triggers for the AutoPilot engine.
 *
 * An event here is a recorded domain change with a timestamp: a member
 * registering, a video going live, a payout being requested, a ticket being
 * opened, a report being filed, earnings being approved. A rule with a
 * `triggerEvent` only fires when at least `triggerThreshold` of those changes
 * landed inside the last `triggerWindowHours`.
 *
 * There is deliberately no second delivery engine and no second audience
 * resolver: this module only answers "did the thing happen, and how often".
 * Delivery, quiet hours, daily caps and audience all stay in `lib/autopilot`.
 *
 * One approximation is worth naming: a video is counted from its upload time
 * filtered to PUBLISHED, so a video that sat in moderation across the window
 * boundary can be missed. Nothing else is estimated - the other five read the
 * real timestamp of the real row.
 */
export const EVENT_KINDS = [
  'USER_SIGNUP',
  'VIDEO_PUBLISHED',
  'PAYOUT_REQUESTED',
  'TICKET_OPENED',
  'REPORT_FILED',
  'EARNINGS_APPROVED'
] as const;

export type AutoPilotEventKind = (typeof EVENT_KINDS)[number];

export const EVENT_LABELS: Record<AutoPilotEventKind, string> = {
  USER_SIGNUP: 'عضو جديد يسجّل',
  VIDEO_PUBLISHED: 'فيديو يُنشر',
  PAYOUT_REQUESTED: 'طلب سحب أرباح',
  TICKET_OPENED: 'تذكرة دعم تُفتح',
  REPORT_FILED: 'بلاغ جديد',
  EARNINGS_APPROVED: 'اعتماد أرباح'
};

export function isEventKind(value: unknown): value is AutoPilotEventKind {
  return typeof value === 'string' && (EVENT_KINDS as readonly string[]).includes(value);
}

/** How many of `kind` were recorded at or after `since`. */
export async function countEvents(kind: AutoPilotEventKind, since: Date): Promise<number> {
  switch (kind) {
    case 'USER_SIGNUP':
      return prisma.user.count({ where: { createdAt: { gte: since } } });
    case 'VIDEO_PUBLISHED':
      return prisma.video.count({ where: { status: 'PUBLISHED', createdAt: { gte: since } } });
    case 'PAYOUT_REQUESTED':
      return prisma.payout.count({ where: { requestedAt: { gte: since } } });
    case 'TICKET_OPENED':
      return prisma.supportTicket.count({ where: { createdAt: { gte: since } } });
    case 'REPORT_FILED':
      return prisma.report.count({ where: { createdAt: { gte: since } } });
    case 'EARNINGS_APPROVED':
      return prisma.earningsLedger.count({ where: { approvedAt: { gte: since } } });
  }
}

export type TriggerInput = {
  triggerEvent: string | null;
  triggerThreshold: number;
  triggerWindowHours: number;
  triggerOnce: boolean;
  triggerFiredAt: Date | null;
};

export type TriggerState = {
  event: AutoPilotEventKind;
  label: string;
  count: number;
  threshold: number;
  windowHours: number;
  /** The window holds enough events for the rule to fire. */
  eligible: boolean;
  once: boolean;
  /** A once-only rule already fired and will not fire again until re-armed. */
  alreadyFired: boolean;
  firedAt: string | null;
};

/** Read the live event count for a rule's trigger. Null when it has none. */
export async function evaluateTrigger(rule: TriggerInput): Promise<TriggerState | null> {
  if (!isEventKind(rule.triggerEvent)) return null;
  const kind = rule.triggerEvent;
  const windowHours = Math.max(1, rule.triggerWindowHours || 24);
  const threshold = Math.max(1, rule.triggerThreshold || 1);
  const since = new Date(Date.now() - windowHours * 3_600_000);
  const count = await countEvents(kind, since);
  return {
    event: kind,
    label: EVENT_LABELS[kind],
    count,
    threshold,
    windowHours,
    eligible: count >= threshold,
    once: rule.triggerOnce,
    alreadyFired: rule.triggerOnce && !!rule.triggerFiredAt,
    firedAt: rule.triggerFiredAt ? rule.triggerFiredAt.toISOString() : null
  };
}
