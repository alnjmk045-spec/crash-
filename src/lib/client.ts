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
    throw new ApiClientError(errorMessage(payload, res.status), res.status, errorCode(payload));
  }
  return unwrap<T>(payload);
}

/** Extract a human readable message from any API error shape. */
function errorMessage(payload: unknown, status: number): string {
  if (payload && typeof payload === 'object') {
    const p = payload as Record<string, unknown>;
    const err = p.error;
    if (typeof err === 'string' && err.trim()) return err;
    if (err && typeof err === 'object') {
      const e = err as Record<string, unknown>;
      if (typeof e.message === 'string' && e.message.trim()) return e.message;
    }
    if (typeof p.message === 'string' && p.message.trim()) return p.message;
  }
  if (typeof payload === 'string' && payload.trim()) return payload;
  if (status === 401) return 'لازم تسجّل الدخول الأول';
  if (status === 403) return 'مش مسموح لك بالخطوة دي';
  if (status === 404) return 'الصفحة أو العنصر مش موجود';
  if (status === 429) return 'محاولات كتير — استنى شوية وجرّب تاني';
  if (status >= 500) return 'حصلت مشكلة عندنا — جرّب تاني بعد لحظة';
  return 'حصل خطأ غير متوقع — جرّب تاني';
}

function errorCode(payload: unknown): string | undefined {
  if (payload && typeof payload === 'object') {
    const p = payload as Record<string, unknown>;
    const err = p.error;
    if (err && typeof err === 'object') {
      const code = (err as Record<string, unknown>).code;
      if (typeof code === 'string') return code;
    }
    if (typeof p.code === 'string') return p.code;
  }
  return undefined;
}

/** Unwrap the `{ ok: true, data }` envelope returned by the API layer. */
function unwrap<T>(payload: unknown): T {
  if (payload && typeof payload === 'object' && 'ok' in (payload as object)) {
    const p = payload as { ok?: unknown; data?: unknown };
    if (p.ok === true) return p.data as T;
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

export function money(cents: number, currency = 'USD', locale = 'en-US'): string {
  return new Intl.NumberFormat(locale, { style: 'currency', currency }).format(cents / 100);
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
