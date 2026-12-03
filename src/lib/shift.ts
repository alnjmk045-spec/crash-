import { prisma } from './db';

/**
 * Staff working hours + real-time presence.
 *
 * - Presence: the app heartbeats to /api/presence; a user counts as online
 *   when their lastActiveAt is inside ONLINE_WINDOW_MIN.
 * - Shifts: a StaffShift row limits panel access and support notifications to
 *   the scheduled window (Africa/Cairo). No row (or active=false) means the
 *   account is unrestricted, so existing staff are unaffected until the owner
 *   sets a schedule.
 */

export const ONLINE_WINDOW_MIN = 5;

export type ShiftLike = {
  days: number[];
  startMin: number;
  endMin: number;
  active: boolean;
} | null;

/** Current weekday (0 = Sunday) and minutes since midnight in Africa/Cairo. */
export function cairoClock(at: Date = new Date()): { day: number; minutes: number } {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Africa/Cairo',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23'
  }).formatToParts(at);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
  const DAYS: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  return { day: DAYS[get('weekday')] ?? 0, minutes: Number(get('hour')) * 60 + Number(get('minute')) };
}

/** True when `at` falls inside the shift. Null/inactive shift = always allowed. */
export function isInShift(shift: ShiftLike, at: Date = new Date()): boolean {
  if (!shift || !shift.active) return true;
  const { day, minutes } = cairoClock(at);
  if (shift.startMin > shift.endMin) {
    // Overnight window, e.g. 22:00 -> 06:00. The early-morning tail belongs to
    // a shift that started on the previous weekday.
    const yesterday = (day + 6) % 7;
    if (minutes <= shift.endMin) return shift.days.includes(yesterday);
    return shift.days.includes(day) && minutes >= shift.startMin;
  }
  return shift.days.includes(day) && minutes >= shift.startMin && minutes <= shift.endMin;
}

export type ShiftGate = 'ok' | 'outside' | 'no_shift';

/**
 * Decides whether a non-root staff account may work right now.
 * - active shift: allowed only inside the window ('outside' otherwise)
 * - no active shift: allowed, unless requireShift is on, then 'no_shift'
 */
export function shiftGate(shift: ShiftLike, requireShift: boolean, at: Date = new Date()): ShiftGate {
  if (!shift || !shift.active) return requireShift ? 'no_shift' : 'ok';
  return isInShift(shift, at) ? 'ok' : 'outside';
}

/** Owner switch (STAFF_REQUIRE_SHIFT=1): staff without a schedule get no access until one is set. Off by default. */
export function staffRequireShift(): boolean {
  return process.env.STAFF_REQUIRE_SHIFT === '1';
}

export function isOnlineAt(lastActiveAt: Date | null | undefined, now: Date = new Date()): boolean {
  if (!lastActiveAt) return false;
  return now.getTime() - lastActiveAt.getTime() <= ONLINE_WINDOW_MIN * 60_000;
}

/**
 * Of the given staff user ids, who is inside their scheduled hours right now
 * (presence not required). No shift row means unrestricted.
 */
export async function inShiftStaffIds(userIds: string[], now: Date = new Date()): Promise<Set<string>> {
  if (userIds.length === 0) return new Set();
  const users = await prisma.user.findMany({
    where: { id: { in: userIds } },
    select: { id: true, shift: true }
  });
  const out = new Set<string>();
  for (const u of users) {
    if (isInShift(u.shift, now)) out.add(u.id);
  }
  return out;
}

const DAY_LABELS_AR = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

export function shiftSummaryAr(shift: ShiftLike): string {
  if (!shift) return 'بدون مواعيد محددة';
  if (!shift.active) return 'المواعيد موقوفة مؤقتًا';
  const fmt = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  const days = shift.days.length === 7 ? 'كل الأيام' : shift.days.slice().sort((a, b) => a - b).map((d) => DAY_LABELS_AR[d]).join('، ');
  return `${days} · ${fmt(shift.startMin)} - ${fmt(shift.endMin)}`;
}

/* ------------------------- shift start/end alerts ------------------------- */

export type ShiftBoundary = 'start' | 'end';

/**
 * Which boundary (if any) occurred within the last `windowMin` minutes, in
 * Cairo wall-clock terms. Overnight shifts: the early-morning end belongs to
 * a shift that started on the previous weekday.
 */
export function boundaryDue(
  shift: { days: number[]; startMin: number; endMin: number },
  day: number,
  minutes: number,
  windowMin = 60
): ShiftBoundary | null {
  const inWindow = (b: number) => {
    const diff = (minutes - b + 1440) % 1440;
    return diff >= 0 && diff <= windowMin;
  };
  const yesterday = (day + 6) % 7;
  if (shift.startMin > shift.endMin) {
    if (shift.days.includes(yesterday) && inWindow(shift.endMin)) return 'end';
    if (shift.days.includes(day) && inWindow(shift.startMin)) return 'start';
    return null;
  }
  if (!shift.days.includes(day)) return null;
  if (inWindow(shift.endMin)) return 'end';
  if (inWindow(shift.startMin)) return 'start';
  return null;
}

/** The UTC instant of the most recent Cairo midnight (DST-safe). */
export function cairoMidnightUtc(now: Date = new Date()): Date {
  const dayFmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit' });
  const [y, m, d] = dayFmt.format(now).split('-').map(Number);
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Africa/Cairo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23'
  }).formatToParts(now);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0);
  const cairoAsUtc = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'));
  const offsetMs = cairoAsUtc - Math.floor(now.getTime() / 60000) * 60000;
  return new Date(Date.UTC(y, m - 1, d) - offsetMs);
}
