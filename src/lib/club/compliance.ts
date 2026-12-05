import type { ClubAccount } from '@prisma/client';
import { ApiError } from '@/lib/http';

/**
 * CLUB compliance gates.
 *
 * Real-money mode is OFF unless BOTH flags are explicitly set by the owner:
 *   CLUB_REAL_MONEY_ENABLED=true
 *   CLUB_LIVE_APPROVED=true
 *
 * Until then the Club runs in SANDBOX mode: top-ups are test credits, are
 * labelled as such everywhere, and withdrawals are recorded but cannot be
 * paid out. This is deliberate: real money is a two-key switch that only the
 * owner can turn, and the RNG, KYC and audit paths are already in place.
 */
export function clubLiveMode(): boolean {
  return process.env.CLUB_REAL_MONEY_ENABLED === 'true' && process.env.CLUB_LIVE_APPROVED === 'true';
}

export function clubMode(): 'LIVE' | 'SANDBOX' {
  return clubLiveMode() ? 'LIVE' : 'SANDBOX';
}

const DEFAULT_BLOCKED = ['KP', 'IR', 'SY', 'CU'];

export function blockedCountries(): string[] {
  const raw = process.env.CLUB_BLOCKED_COUNTRIES;
  if (raw === undefined) return DEFAULT_BLOCKED;
  return raw
    .split(',')
    .map((s) => s.trim().toUpperCase())
    .filter(Boolean);
}

export function assertCountryAllowed(country: string | null | undefined) {
  const cc = (country || 'ZZ').toUpperCase();
  if (cc === 'ZZ') {
    throw new ApiError(422, 'اختر الدولة أولاً / Select your country first', 'COUNTRY_REQUIRED');
  }
  if (blockedCountries().includes(cc)) {
    throw new ApiError(403, 'الخدمة غير متاحة في دولتك / Not available in your country', 'COUNTRY_BLOCKED');
  }
}

export function ageFromDob(dob: Date | null | undefined): number | null {
  if (!dob) return null;
  const now = new Date();
  let age = now.getUTCFullYear() - dob.getUTCFullYear();
  const m = now.getUTCMonth() - dob.getUTCMonth();
  if (m < 0 || (m === 0 && now.getUTCDate() < dob.getUTCDate())) age -= 1;
  return age;
}

export function assertAdult(dob: Date | null | undefined) {
  const age = ageFromDob(dob);
  if (age === null || age < 18) {
    throw new ApiError(403, 'يجب أن يكون عمرك 18 عامًا على الأقل / You must be 18+', 'UNDERAGE');
  }
}

export function assertNotSelfExcluded(account: Pick<ClubAccount, 'selfExcludedUntil'>) {
  if (account.selfExcludedUntil && account.selfExcludedUntil > new Date()) {
    throw new ApiError(
      403,
      'الحساب في فترة استبعاد ذاتي / Account is in a self-exclusion period',
      'SELF_EXCLUDED',
      { until: account.selfExcludedUntil }
    );
  }
}

export function assertActive(account: Pick<ClubAccount, 'status'>) {
  if (account.status !== 'ACTIVE') {
    throw new ApiError(403, 'الحساب غير نشط / Account is not active', 'ACCOUNT_INACTIVE');
  }
}

/** Gate for placing a real or sandbox stake. */
export function assertCanPlay(
  account: Pick<ClubAccount, 'status' | 'selfExcludedUntil' | 'ageVerified' | 'dateOfBirth'>,
  opts: { live: boolean }
) {
  assertActive(account);
  assertNotSelfExcluded(account);
  if (opts.live) {
    assertAdult(account.dateOfBirth);
    if (!account.ageVerified) {
      throw new ApiError(403, 'يجب توثيق العمر قبل اللعب / Verify your age before playing', 'AGE_UNVERIFIED');
    }
  }
}

/** Gate for creating a deposit request. */
export function assertCanDeposit(
  account: Pick<ClubAccount, 'status' | 'selfExcludedUntil' | 'kycStatus'>,
  amount: number,
  recentApprovedTotal: number,
  dailyLimit: number
) {
  assertActive(account);
  assertNotSelfExcluded(account);
  if (recentApprovedTotal + amount > dailyLimit) {
    throw new ApiError(422, 'تجاوزت حد الإيداع اليومي / Daily deposit limit exceeded', 'DEPOSIT_LIMIT');
  }
}

/** Gate for creating a withdrawal request. */
export function assertCanWithdraw(account: Pick<ClubAccount, 'status' | 'selfExcludedUntil' | 'kycStatus'>) {
  assertActive(account);
  assertNotSelfExcluded(account);
  if (account.kycStatus !== 'VERIFIED') {
    throw new ApiError(403, 'يجب إكمال التحقق من الهوية للسحب / Complete KYC to withdraw', 'KYC_REQUIRED');
  }
  if (!clubLiveMode()) {
    throw new ApiError(
      403,
      'السحب المالي معطّل حتى اعتماد التشغيل الرسمي / Cash withdrawals are disabled until live mode is approved',
      'LIVE_MODE_REQUIRED'
    );
  }
}
