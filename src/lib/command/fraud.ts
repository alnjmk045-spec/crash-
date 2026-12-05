/**
 * Fraud signal scoring.
 *
 * The signals are counts of things the database already records. Scoring is a
 * small, transparent function so the owner can see exactly why a subject ranks
 * where it does — no black box, no invented risk number.
 */
export type FraudKind = 'shared_ip' | 'referral_burst' | 'payout_velocity' | 'failed_logins';

export type FraudSignalRow = {
  kind: FraudKind;
  subjectId: string;
  subjectLabel: string;
  /** Primary count for the signal (accounts, requests, failures…). */
  count: number;
  detail: Record<string, string | number>;
  score: number;
  status: string;
};

export const FRAUD_KIND_LABELS: Record<FraudKind, string> = {
  shared_ip: 'حسابات متعددة على نفس العنوان',
  referral_burst: 'تسجيلات إحالة متلاحقة',
  payout_velocity: 'طلبات سحب متكررة',
  failed_logins: 'محاولات دخول فاسلة متكررة'
};

/** 0-100. Each kind has its own threshold, then 10 points per unit above it. */
export function scoreSignal(kind: FraudKind, count: number): number {
  const base: Record<FraudKind, number> = {
    shared_ip: 3,
    referral_burst: 5,
    payout_velocity: 3,
    failed_logins: 10
  };
  const excess = Math.max(0, count - base[kind] + 1);
  return Math.min(100, 30 + excess * 10);
}

export function severityOf(score: number): 'critical' | 'warning' | 'info' {
  if (score >= 70) return 'critical';
  if (score >= 50) return 'warning';
  return 'info';
}

/** Merge a computed signal with the triage decision stored in the database. */
export function withStatus(rows: Omit<FraudSignalRow, 'status'>[], decisions: { kind: string; subjectId: string; status: string }[]): FraudSignalRow[] {
  const map = new Map(decisions.map((d) => [`${d.kind}:${d.subjectId}`, d.status]));
  return rows
    .map((r) => ({ ...r, status: map.get(`${r.kind}:${r.subjectId}`) ?? 'OPEN' }))
    .sort((a, b) => b.score - a.score);
}
