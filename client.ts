'use client';

export async function api<T = unknown>(
  path: string,
  init?: RequestInit & { json?: unknown }
): Promise<T> {
  const { json, ...rest } = init || {};
  const res = await fetch(path, {
    ...rest,
    headers: {
      ...(json !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(rest.headers || {})
    },
    body: json !== undefined ? JSON.stringify(json) : rest.body,
    credentials: 'same-origin',
    cache: 'no-store'
  });
  let payload: unknown = null;
  const text = await res.text();
  try {
    payload = text ? JSON.parse(text) : null;
  } catch {
    payload = null;
  }
  if (!res.ok) {
    const err = payload as { error?: string; code?: string } | null;
    throw new ApiClientError(err?.error || `HTTP ${res.status}`, res.status, err?.code);
  }
  return payload as T;
}

export class ApiClientError extends Error {
  status: number;
  code?: string;
  constructor(message: string, status: number, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function fmt(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}

export function money(cents: number, currency = 'USD'): string {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(cents / 100);
}

export function ago(input: string | Date, lang: 'ar' | 'en' = 'ar'): string {
  const d = typeof input === 'string' ? new Date(input) : input;
  const sec = Math.max(1, Math.floor((Date.now() - d.getTime()) / 1000));
  const table: [number, string, string][] = [
    [60, 'ثانية', 's'],
    [3600, 'دقيقة', 'm'],
    [86400, 'ساعة', 'h'],
    [604800, 'يوم', 'd'],
    [2592000, 'أسبوع', 'w'],
    [31536000, 'شهر', 'mo']
  ];
  let prev = 1;
  for (const [limit, ar, en] of table) {
    if (sec < limit) {
      const v = Math.floor(sec / prev);
      return lang === 'ar' ? `قبل ${v} ${ar}` : `${v}${en} ago`;
    }
    prev = limit;
  }
  return lang === 'ar' ? 'قبل سنة' : '1y ago';
}
