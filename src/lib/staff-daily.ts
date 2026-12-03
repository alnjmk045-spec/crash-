import { z } from 'zod';

/** Egypt runs the platform: "today" for staff reporting is Africa/Cairo. */
export function cairoDateKey(d = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Cairo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(d);
}

export function isDateKey(v: unknown): v is string {
  return typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
}

export const dailyReportSchema = z.object({
  summary: z.string().trim().min(10, 'اكتب ملخصًا لا يقل عن 10 أحرف').max(2000),
  issues: z.string().trim().max(1000).optional().nullable(),
  needs: z.string().trim().max(1000).optional().nullable()
});

/** Oversight departments whose members may see every report and the roster. */
export const DAILY_OVERSIGHT_DEPARTMENTS = ['hr_manager', 'management_supervisor', 'administrator'] as const;

/**
 * Who can see every department's reports and the attendance roster:
 * root, anyone holding staff.daily.read or supervisor.read, and members of the
 * oversight departments (covers staff rows created before the permission existed).
 */
export function canReadAllDaily(permissions: string[], isRoot: boolean, department?: string | null): boolean {
  if (isRoot) return true;
  if (permissions.includes('staff.daily.read') || permissions.includes('supervisor.read')) return true;
  return Boolean(department && (DAILY_OVERSIGHT_DEPARTMENTS as readonly string[]).includes(department));
}
