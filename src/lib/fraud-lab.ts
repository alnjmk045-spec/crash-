/**
 * Fraud lab: turns the signals the platform already logs into ranked,
 * explainable risk items for staff review.
 *
 * Pure functions only. The admin API runs the database aggregates and hands the
 * rows in here, so the scoring stays testable without a database and every row
 * on the console traces back to something that actually happened.
 */

export type RiskLevel = 'high' | 'medium' | 'low';

export type SignalKind =
  | 'SHARED_IP'
  | 'VIEW_FARMING'
  | 'POINTS_VELOCITY'
  | 'OFFERWALL_ABUSE'
  | 'LOGIN_FAILURES';

export type Signal = {
  key: string;
  kind: SignalKind;
  level: RiskLevel;
  /** 0-100, higher is worse. */
  score: number;
  /** What or who is flagged. */
  subject: string;
  /** Arabic sentence staff can act on. */
  detail: string;
  /** Where to look next, when the subject maps to a console page. */
  href: string | null;
};

export const FRAUD_THRESHOLDS = {
  /** Distinct accounts sharing one masked IP inside the window. */
  sharedIpAccounts: 3,
  /** Login events from that shared IP before it counts. */
  sharedIpEvents: 4,
  /** Distinct viewers one IP produced on a single video. */
  videoViewersPerIp: 5,
  /** Positive points one account can earn inside the window. */
  pointsPerDay: 2000,
  /** Distinct accounts converting offers from one IP. */
  offerwallAccountsPerIp: 2,
  /** Offer credits from that IP before it counts. */
  offerwallCredits: 500,
  /** Failed logins on one account inside the window. */
  failedLogins: 8
} as const;

export const LEVEL_CUTOFFS = { high: 70, medium: 45 } as const;

export const KIND_LABEL: Record<SignalKind, string> = {
  SHARED_IP: 'شبكة مشتركة',
  VIEW_FARMING: 'تضخيم مشاهدات',
  POINTS_VELOCITY: 'سرعة كسب النقاط',
  OFFERWALL_ABUSE: 'استغلال العروض',
  LOGIN_FAILURES: 'محاولات دخول فاشلة'
};

export const LEVEL_LABEL: Record<RiskLevel, string> = {
  high: 'خطر عالٍ',
  medium: 'يحتاج مراجعة',
  low: 'ملاحظة'
};

export function levelFor(score: number): RiskLevel {
  if (score >= LEVEL_CUTOFFS.high) return 'high';
  if (score >= LEVEL_CUTOFFS.medium) return 'medium';
  return 'low';
}

function clamp(score: number): number {
  if (!Number.isFinite(score)) return 0;
  return Math.max(0, Math.min(100, Math.round(score)));
}

function build(
  key: string,
  kind: SignalKind,
  score: number,
  subject: string,
  detail: string,
  href: string | null
): Signal {
  const safe = clamp(score);
  return { key, kind, level: levelFor(safe), score: safe, subject, detail, href };
}

/** Several accounts signing in from one network address. */
export function sharedIpSignal(row: { ip: string; accounts: number; events: number }): Signal | null {
  if (row.accounts < FRAUD_THRESHOLDS.sharedIpAccounts) return null;
  if (row.events < FRAUD_THRESHOLDS.sharedIpEvents) return null;
  const score =
    45 +
    8 * (row.accounts - FRAUD_THRESHOLDS.sharedIpAccounts) +
    2 * (row.events - FRAUD_THRESHOLDS.sharedIpEvents);
  return build(
    `ip:${row.ip}`,
    'SHARED_IP',
    score,
    row.ip,
    `${row.accounts} حساب دخل من نفس الشبكة خلال 24 ساعة (${row.events} حدث دخول).`,
    null
  );
}

/** One network address producing several distinct viewers on the same video. */
export function viewFarmingSignal(row: {
  videoId: string;
  /** Optional: the video title, when the column is available. */
  title?: string | null;
  maxViewersPerIp: number;
  views: number;
  ips: number;
}): Signal | null {
  if (row.maxViewersPerIp < FRAUD_THRESHOLDS.videoViewersPerIp) return null;
  const score = 50 + 8 * (row.maxViewersPerIp - FRAUD_THRESHOLDS.videoViewersPerIp);
  return build(
    `video:${row.videoId}`,
    'VIEW_FARMING',
    score,
    row.title || row.videoId,
    `${row.maxViewersPerIp} مشاهد من شبكة واحدة على نفس الفيديو (${row.views} مشاهدة من ${row.ips} شبكة).`,
    '/admin/videos'
  );
}

/** One account earning points faster than normal play can. */
export function pointsVelocitySignal(row: {
  userId: string;
  username: string;
  points: number;
  entries: number;
}): Signal | null {
  if (row.points < FRAUD_THRESHOLDS.pointsPerDay) return null;
  const score = 40 + (30 * (row.points - FRAUD_THRESHOLDS.pointsPerDay)) / FRAUD_THRESHOLDS.pointsPerDay;
  return build(
    `points:${row.userId}`,
    'POINTS_VELOCITY',
    score,
    `@${row.username}`,
    `${row.points} نقطة خلال 24 ساعة من ${row.entries} حركة.`,
    `/admin/users?q=${encodeURIComponent(row.username)}`
  );
}

/** Several accounts converting offers from one network address. */
export function offerwallIpSignal(row: { ip: string; accounts: number; credits: number }): Signal | null {
  if (row.accounts < FRAUD_THRESHOLDS.offerwallAccountsPerIp) return null;
  if (row.credits < FRAUD_THRESHOLDS.offerwallCredits) return null;
  const score =
    55 +
    15 * (row.accounts - FRAUD_THRESHOLDS.offerwallAccountsPerIp) +
    (10 * (row.credits - FRAUD_THRESHOLDS.offerwallCredits)) / FRAUD_THRESHOLDS.offerwallCredits;
  return build(
    `offerwall:${row.ip}`,
    'OFFERWALL_ABUSE',
    score,
    row.ip,
    `${row.accounts} حسابات حوّلت عروضاً من نفس الشبكة (${row.credits} كريدت).`,
    '/admin/offerwall'
  );
}

/** Repeated failed sign-ins on one account. */
export function loginFailureSignal(row: { userId: string; username: string; failures: number }): Signal | null {
  if (row.failures < FRAUD_THRESHOLDS.failedLogins) return null;
  const score = 35 + 5 * (row.failures - FRAUD_THRESHOLDS.failedLogins);
  return build(
    `login:${row.userId}`,
    'LOGIN_FAILURES',
    score,
    `@${row.username}`,
    `${row.failures} محاولة دخول فاشلة خلال 24 ساعة.`,
    '/admin/security'
  );
}

/** Worst first, stable for equal scores. */
export function rankSignals(signals: Signal[]): Signal[] {
  return [...signals].sort((a, b) => b.score - a.score || a.key.localeCompare(b.key));
}

export function summarizeSignals(signals: Signal[]): {
  total: number;
  high: number;
  medium: number;
  low: number;
  topScore: number;
} {
  let high = 0;
  let medium = 0;
  let low = 0;
  let topScore = 0;
  for (const s of signals) {
    if (s.level === 'high') high += 1;
    else if (s.level === 'medium') medium += 1;
    else low += 1;
    if (s.score > topScore) topScore = s.score;
  }
  return { total: signals.length, high, medium, low, topScore };
}
