/**
 * Health helpers for the admin status console. Pure so they can be tested
 * without a database; the endpoint only counts rows and hands them here.
 */

export type HealthLevel = 'ok' | 'warn' | 'down';

export type HealthInput = {
  /** Provider errors logged in the last 24 hours. */
  providerErrors: number;
  /** Telegram sends that failed in the last 24 hours. */
  telegramFailures: number;
  /** The AI provider failed since this server instance started. */
  aiError: boolean;
  /** Rate-limit keys still counting down. */
  rateLimitedKeys: number;
};

/** Provider errors in a day that mean something is properly broken. */
export const DOWN_AFTER_PROVIDER_ERRORS = 20;

export function overallStatus(input: HealthInput): HealthLevel {
  if (input.providerErrors >= DOWN_AFTER_PROVIDER_ERRORS) return 'down';
  if (input.providerErrors > 0 || input.telegramFailures > 0 || input.aiError) return 'warn';
  return 'ok';
}

export const LEVEL_AR: Record<HealthLevel, string> = {
  ok: 'سليم',
  warn: 'يحتاج متابعة',
  down: 'متعطل'
};

/**
 * Rate-limit keys can contain a user id or an address. Staff only need to tell
 * rows apart, so the middle is dropped.
 */
export function maskKey(key: string): string {
  const trimmed = key.trim();
  if (trimmed.length <= 12) return trimmed.length > 4 ? `${trimmed.slice(0, 3)}…` : '…';
  return `${trimmed.slice(0, 6)}…${trimmed.slice(-4)}`;
}

export function describeProviderErrors(count: number): string {
  if (count === 0) return 'لا أخطاء مسجّلة من مزودي الخدمة خلال 24 ساعة.';
  if (count >= DOWN_AFTER_PROVIDER_ERRORS) return `${count} خطأ من مزودي الخدمة خلال 24 ساعة — يحتاج تدخلاً.`;
  return `${count} خطأ من مزودي الخدمة خلال 24 ساعة.`;
}
