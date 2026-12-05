/**
 * Rules for the account and settings surface (/account/*).
 *
 * Everything here is pure: no prisma, no next/headers, no React, so the tests
 * can exercise it directly. The pages and the API routes both read their
 * defaults, validation and labels from this file, which is why a toggle can
 * never drift from the value the server enforces.
 */

export type Lang = 'ar' | 'en';

/* ------------------------------------------------------------------ language */

export const LANGUAGE_COOKIE = 'fortress_lang';
export const DEFAULT_LANGUAGE: Lang = 'ar';

export const LANGUAGES: { code: Lang; labelAr: string; labelEn: string }[] = [
  { code: 'ar', labelAr: 'العربية', labelEn: 'Arabic' },
  { code: 'en', labelAr: 'الإنجليزية', labelEn: 'English' }
];

export function parseLanguage(value: unknown): Lang | null {
  return value === 'ar' || value === 'en' ? value : null;
}

/** Pick the string for the active language. Keeps every surface bilingual. */
export function t(lang: Lang, ar: string, en: string): string {
  return lang === 'ar' ? ar : en;
}

/* ------------------------------------------------------------------ timezone */

export const DEFAULT_TIMEZONE = 'Africa/Cairo';

/**
 * The zones the picker offers. Any other valid IANA zone is still accepted by
 * the API, so a member who moves somewhere unlisted is never stuck.
 */
export const TIMEZONES: { id: string; labelAr: string; labelEn: string }[] = [
  { id: 'Africa/Cairo', labelAr: 'القاهرة (EET)', labelEn: 'Cairo (EET)' },
  { id: 'Africa/Casablanca', labelAr: 'الدار البيضاء', labelEn: 'Casablanca' },
  { id: 'Africa/Algiers', labelAr: 'الجزائر', labelEn: 'Algiers' },
  { id: 'Africa/Tunis', labelAr: 'تونس', labelEn: 'Tunis' },
  { id: 'Africa/Khartoum', labelAr: 'الخرطوم', labelEn: 'Khartoum' },
  { id: 'Asia/Riyadh', labelAr: 'الرياض', labelEn: 'Riyadh' },
  { id: 'Asia/Dubai', labelAr: 'دبي', labelEn: 'Dubai' },
  { id: 'Asia/Qatar', labelAr: 'الدوحة', labelEn: 'Doha' },
  { id: 'Asia/Kuwait', labelAr: 'الكويت', labelEn: 'Kuwait' },
  { id: 'Asia/Amman', labelAr: 'عمّان', labelEn: 'Amman' },
  { id: 'Asia/Beirut', labelAr: 'بيروت', labelEn: 'Beirut' },
  { id: 'Asia/Baghdad', labelAr: 'بغداد', labelEn: 'Baghdad' },
  { id: 'Asia/Istanbul', labelAr: 'إستانبول', labelEn: 'Istanbul' },
  { id: 'Europe/London', labelAr: 'لندن', labelEn: 'London' },
  { id: 'Europe/Paris', labelAr: 'باريس', labelEn: 'Paris' },
  { id: 'Europe/Berlin', labelAr: 'برلين', labelEn: 'Berlin' },
  { id: 'America/New_York', labelAr: 'نيويورك', labelEn: 'New York' },
  { id: 'America/Chicago', labelAr: 'شيكاغو', labelEn: 'Chicago' },
  { id: 'America/Los_Angeles', labelAr: 'لوس أنجلوس', labelEn: 'Los Angeles' },
  { id: 'UTC', labelAr: 'التوقيت العالمي (UTC)', labelEn: 'UTC' }
];

/** True when the platform's own Intl implementation recognises the zone. */
export function isValidTimezone(value: unknown): value is string {
  if (typeof value !== 'string' || !value.trim()) return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

/** Stored value when usable, otherwise the platform default (never blank). */
export function resolveTimezone(stored: string | null | undefined): string {
  return isValidTimezone(stored) ? stored : DEFAULT_TIMEZONE;
}

export function formatInTimezone(iso: string | Date, timezone: string, lang: Lang): string {
  const date = iso instanceof Date ? iso : new Date(iso);
  if (Number.isNaN(date.getTime())) return String(iso);
  try {
    return new Intl.DateTimeFormat(lang === 'ar' ? 'ar-EG' : 'en-GB', {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: resolveTimezone(timezone)
    }).format(date);
  } catch {
    return date.toISOString();
  }
}

/** "UTC+02:00" for the zone right now, so the picker can show what it means. */
export function timezoneOffsetLabel(timezone: string, at: Date = new Date()): string {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: resolveTimezone(timezone),
      timeZoneName: 'shortOffset'
    }).formatToParts(at);
    return parts.find((p) => p.type === 'timeZoneName')?.value || 'UTC';
  } catch {
    return 'UTC';
  }
}

/* ------------------------------------------------------------------- privacy */

export type PrivacySettings = {
  /** The public followers list on /u/<handle>. */
  followersVisible: boolean;
  /** Whether other members may start a chat with me. */
  dmEnabled: boolean;
  /** Whether /u/<handle> is readable by anyone but me. */
  profileVisible: boolean;
  /** Whether I appear in search results. */
  searchVisible: boolean;
};

export const DEFAULT_PRIVACY: PrivacySettings = {
  followersVisible: true,
  dmEnabled: true,
  profileVisible: true,
  searchVisible: true
};

export function privacyFromProfile(
  profile: {
    followersVisible?: boolean | null;
    dmEnabled?: boolean | null;
    profileVisible?: boolean | null;
    searchVisible?: boolean | null;
  } | null
  | undefined
): PrivacySettings {
  return {
    followersVisible: profile?.followersVisible ?? DEFAULT_PRIVACY.followersVisible,
    dmEnabled: profile?.dmEnabled ?? DEFAULT_PRIVACY.dmEnabled,
    profileVisible: profile?.profileVisible ?? DEFAULT_PRIVACY.profileVisible,
    searchVisible: profile?.searchVisible ?? DEFAULT_PRIVACY.searchVisible
  };
}

/** Keeps only the keys present in the payload, so a partial PATCH is safe. */
export function parsePrivacyPatch(input: unknown): Partial<PrivacySettings> | null {
  if (!input || typeof input !== 'object') return null;
  const out: Partial<PrivacySettings> = {};
  for (const key of Object.keys(DEFAULT_PRIVACY) as (keyof PrivacySettings)[]) {
    const value = (input as Record<string, unknown>)[key];
    if (value === undefined) continue;
    if (typeof value !== 'boolean') return null;
    out[key] = value;
  }
  return out;
}

/* ------------------------------------------------------------- notifications */

export type NotificationSettings = {
  /** The one evening "daily bonus" nudge. */
  dailyReminder: boolean;
  /** Device push. */
  push: boolean;
  /** Mirror to a linked Telegram account. */
  telegram: boolean;
  /** Follows, likes, comments and video status. */
  community: boolean;
  /** Earnings and campaign results. */
  rewards: boolean;
};

export const DEFAULT_NOTIFICATIONS: NotificationSettings = {
  dailyReminder: true,
  push: true,
  telegram: true,
  community: true,
  rewards: true
};

export function notificationsFromUser(
  user: {
    dailyReminder?: boolean | null;
    notifyPush?: boolean | null;
    notifyTelegram?: boolean | null;
    notifyCommunity?: boolean | null;
    notifyRewards?: boolean | null;
  } | null
  | undefined
): NotificationSettings {
  return {
    dailyReminder: user?.dailyReminder ?? DEFAULT_NOTIFICATIONS.dailyReminder,
    push: user?.notifyPush ?? DEFAULT_NOTIFICATIONS.push,
    telegram: user?.notifyTelegram ?? DEFAULT_NOTIFICATIONS.telegram,
    community: user?.notifyCommunity ?? DEFAULT_NOTIFICATIONS.community,
    rewards: user?.notifyRewards ?? DEFAULT_NOTIFICATIONS.rewards
  };
}

export type NotificationKind =
  | 'FOLLOW'
  | 'LIKE'
  | 'COMMENT'
  | 'VIDEO_STATUS'
  | 'CAMPAIGN'
  | 'EARNINGS'
  | 'SYSTEM'
  | 'SUPPORT';

/** Which switch owns a notification type. Critical ones are never gated. */
export function notificationCategory(type: NotificationKind): 'community' | 'rewards' | 'critical' {
  if (type === 'FOLLOW' || type === 'LIKE' || type === 'COMMENT' || type === 'VIDEO_STATUS') return 'community';
  if (type === 'CAMPAIGN' || type === 'EARNINGS') return 'rewards';
  return 'critical';
}

/** False means: do not create/send this notification at all. */
export function isNotificationAllowed(settings: NotificationSettings, type: NotificationKind): boolean {
  const category = notificationCategory(type);
  if (category === 'critical') return true;
  return category === 'community' ? settings.community : settings.rewards;
}

/* ---------------------------------------------------------------- deletion */

export const DELETION_COOL_OFF_DAYS = 14;
const DAY_MS = 24 * 60 * 60 * 1000;

export function deletionExecuteAfter(now: Date = new Date()): Date {
  return new Date(now.getTime() + DELETION_COOL_OFF_DAYS * DAY_MS);
}

/** Whole days left before the sweep may act (0 = today, negative = overdue). */
export function daysUntil(executeAfter: Date | string, now: Date = new Date()): number {
  const target = executeAfter instanceof Date ? executeAfter : new Date(executeAfter);
  return Math.ceil((target.getTime() - now.getTime()) / DAY_MS);
}

export function canCancelDeletion(
  status: 'PENDING' | 'CANCELED' | 'COMPLETED' | null | undefined,
  now: Date = new Date()
): boolean {
  void now;
  return status === 'PENDING';
}

/**
 * The cooling-off is enforced here: the sweep only ever touches a request that
 * is still PENDING and whose executeAfter has passed. A canceled or completed
 * request never matches, and a pending one cannot be pulled forward.
 */
export function isDueForExecution(
  request: { status: 'PENDING' | 'CANCELED' | 'COMPLETED'; executeAfter: Date | string } | null | undefined,
  now: Date = new Date()
): boolean {
  if (!request || request.status !== 'PENDING') return false;
  const target = request.executeAfter instanceof Date ? request.executeAfter : new Date(request.executeAfter);
  return target.getTime() <= now.getTime();
}

/* ---------------------------------------------------------- activity labels */

export const AUDIT_LABELS: Record<string, { ar: string; en: string }> = {
  LOGIN: { ar: 'تسجيل دخول', en: 'Signed in' },
  LOGIN_FAILED: { ar: 'محاولة دخول فاشلة', en: 'Failed sign-in' },
  LOGOUT: { ar: 'تسجيل خروج', en: 'Signed out' },
  REGISTER: { ar: 'إنشاء الحساب', en: 'Account created' },
  PASSWORD_RESET: { ar: 'إعادة تعيين كلمة المرور', en: 'Password reset' },
  TOTP_ENABLED: { ar: 'تفعيل التحقق بخطوتين', en: 'Two-factor turned on' },
  TOTP_DISABLED: { ar: 'إيقاف التحقق بخطوتين', en: 'Two-factor turned off' },
  USER_UPDATE: { ar: 'تحديث بيانات الحساب', en: 'Account details updated' },
  SETTINGS_UPDATE: { ar: 'تغيير الإعدادات', en: 'Settings changed' }
};

/** Human label for an audit action; unknown actions fall back to the raw code. */
export function auditLabel(action: string, lang: Lang): string {
  const entry = AUDIT_LABELS[action];
  if (!entry) return action;
  return lang === 'ar' ? entry.ar : entry.en;
}

export type AuditCategory = 'security' | 'account' | 'content' | 'money' | 'other';

export function auditCategory(action: string): AuditCategory {
  if (action === 'LOGIN' || action === 'LOGIN_FAILED' || action === 'LOGOUT' || action === 'TOTP_ENABLED' || action === 'TOTP_DISABLED' || action === 'PASSWORD_RESET') {
    return 'security';
  }
  if (action === 'REGISTER' || action === 'USER_UPDATE' || action === 'SETTINGS_UPDATE' || action === 'USER_VERIFY' || action === 'USER_UNVERIFY') {
    return 'account';
  }
  if (action === 'VIDEO_MODERATE') return 'content';
  if (action.startsWith('BALANCE_') || action.startsWith('WALLET_') || action.startsWith('PAYOUT_') || action.startsWith('POINTS_') || action.startsWith('EARNINGS_') || action === 'CHIPS_GRANT') {
    return 'money';
  }
  return 'other';
}
