/**
 * When a push may go out.
 *
 * Kareem's rule (2026-12-06): push carries money, account status and one daily
 * reason to return. Money and account status push at any hour, because a
 * rejected withdrawal at 2am is not noise. Everything else holds until 08:00
 * Cairo. Social chatter does not push at all - it lands in the app only, so the
 * channel keeps its value for the messages that matter.
 */
export type Urgency = 'urgent' | 'normal' | 'silent';

export const QUIET_START_HOUR = 22;
export const QUIET_END_HOUR = 8;

const CAIRO = 'Africa/Cairo';

const partsFmt = new Intl.DateTimeFormat('en-GB', {
  timeZone: CAIRO,
  hour12: false,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit'
});

function cairoParts(at: Date) {
  const out: Record<string, number> = {};
  for (const p of partsFmt.formatToParts(at)) {
    if (p.type !== 'literal') out[p.type] = Number(p.value);
  }
  return {
    y: out.year ?? 1970,
    m: out.month ?? 1,
    d: out.day ?? 1,
    h: out.hour === 24 ? 0 : (out.hour ?? 0),
    min: out.minute ?? 0
  };
}

/** Cairo wall-clock hour, 0-23. */
export function cairoHour(at: Date = new Date()): number {
  return cairoParts(at).h;
}

export function inQuietHours(hour: number): boolean {
  return hour >= QUIET_START_HOUR || hour < QUIET_END_HOUR;
}

/** The instant 08:00 Cairo next falls due, as a real UTC instant. */
export function quietEnd(at: Date = new Date()): Date {
  const { y, m, d, h } = cairoParts(at);
  const nextDay = h >= QUIET_START_HOUR;
  const base = new Date(Date.UTC(y, m - 1, d + (nextDay ? 1 : 0), QUIET_END_HOUR, 0, 0));
  // Cairo is UTC+2 or UTC+3 depending on the season, so read the offset off the
  // calendar rather than assuming one.
  const probe = cairoParts(base);
  const asUtc = Date.UTC(probe.y, probe.m - 1, probe.d, probe.h, probe.min);
  return new Date(base.getTime() - (asUtc - base.getTime()));
}

/** The default urgency of a notification type when the caller does not say. */
export function urgencyForType(type: string): Urgency {
  switch (type) {
    case 'EARNINGS':
    case 'SYSTEM':
    case 'SUPPORT':
      return 'urgent';
    case 'LIKE':
    case 'FOLLOW':
    case 'COMMENT':
    case 'VIDEO_STATUS':
    case 'CAMPAIGN':
      return 'silent';
    default:
      return 'normal';
  }
}

export type PushPlan = 'now' | 'hold' | 'none';

/** What to do with a push right now: send it, hold it to 08:00, or drop it. */
export function pushPlan(urgency: Urgency, at: Date = new Date()): PushPlan {
  if (urgency === 'silent') return 'none';
  if (urgency === 'urgent') return 'now';
  return inQuietHours(cairoHour(at)) ? 'hold' : 'now';
}
