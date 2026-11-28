import clsx, { type ClassValue } from 'clsx';

export function cn(...inputs: ClassValue[]) {
  return clsx(inputs);
}

export function formatCents(cents: number, currency = 'USD'): string {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(cents / 100);
}

export function formatNumber(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}

export function timeAgo(date: Date | string, lang: 'ar' | 'en' = 'ar'): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  const sec = Math.floor((Date.now() - d.getTime()) / 1000);
  const units: [number, string, string][] = [
    [60, 'ثانية', 's'],
    [3600, 'دقيقة', 'm'],
    [86400, 'ساعة', 'h'],
    [604800, 'يوم', 'd'],
    [2592000, 'أسبوع', 'w'],
    [31536000, 'شهر', 'mo']
  ];
  if (sec < 10) return lang === 'ar' ? 'الآن' : 'now';
  let prev = 1;
  for (const [limit, ar, en] of units) {
    if (sec < limit) {
      const v = Math.floor(sec / prev);
      return lang === 'ar' ? `قبل ${v} ${ar}` : `${v}${en} ago`;
    }
    prev = limit;
  }
  const years = Math.floor(sec / 31536000);
  return lang === 'ar' ? `قبل ${years} سنة` : `${years}y ago`;
}

export function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');
}

export function clampInt(n: unknown, min: number, max: number, fallback = min): number {
  const v = typeof n === 'number' ? n : Number(n);
  if (!Number.isFinite(v)) return fallback;
  return Math.max(min, Math.min(max, Math.trunc(v)));
}

export const fmt = formatNumber;
