/** Heartbeats arrive about every minute while the app is open. 2 minutes tolerates one missed beat. */
export const ONLINE_WINDOW_MS = 2 * 60_000;

export type PresenceView = { online: boolean; label: string };

export function presenceView(lastActiveAt: Date | string | null | undefined, now: number = Date.now()): PresenceView {
  if (!lastActiveAt) return { online: false, label: 'لم يظهر بعد' };
  const diff = Math.max(0, now - new Date(lastActiveAt).getTime());
  if (diff < ONLINE_WINDOW_MS) return { online: true, label: 'متصل الآن' };
  const min = Math.floor(diff / 60_000);
  if (min < 60) return { online: false, label: `آخر ظهور منذ ${unit(min, 'دقيقة', 'دقيقتين', 'دقائق')}` };
  const h = Math.floor(min / 60);
  if (h < 24) return { online: false, label: `آخر ظهور منذ ${unit(h, 'ساعة', 'ساعتين', 'ساعات')}` };
  const d = Math.floor(h / 24);
  return { online: false, label: `آخر ظهور منذ ${unit(d, 'يوم', 'يومين', 'أيام')}` };
}

/** Arabic count + noun: 1 = singular, 2 = dual, 3-10 = plural, 11+ = number + singular. */
function unit(n: number, one: string, two: string, few: string): string {
  if (n <= 1) return one;
  if (n === 2) return two;
  if (n <= 10) return `${n} ${few}`;
  return `${n} ${one}`;
}
