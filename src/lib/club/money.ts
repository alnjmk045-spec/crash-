/**
 * FORTRESS CLUB — money primitives.
 *
 * All Club amounts are integer minor units (cents). Floats are never used for
 * balances. The Club ledger is completely separate from platform points,
 * casino chips, earnings and WalletAccount.
 */

export const CLUB_MONEY = {
  MIN_DEPOSIT: 500, // 5.00
  MAX_DEPOSIT: 500_000, // 5,000.00
  MIN_WITHDRAWAL: 1_000, // 10.00
  MAX_WITHDRAWAL: 200_000, // 2,000.00
  MIN_BET: 50, // 0.50
  MAX_BET: 100_000, // 1,000.00
  MAX_PAYOUT: 5_000_000, // 50,000.00
  MAX_DAILY_DEPOSIT: 1_000_000, // 10,000.00
  MAX_DAILY_LOSS: 500_000, // 5,000.00
  WITHDRAWAL_FEE_BPS: 0
} as const;

export function isMinorAmount(n: unknown): n is number {
  return typeof n === 'number' && Number.isInteger(n) && n > 0;
}

export function assertMinorAmount(n: unknown, field = 'amount'): number {
  if (!isMinorAmount(n)) {
    throw new Error(`${field} must be a positive integer in minor units`);
  }
  return n;
}

/** Formats minor units for display. Currency is a label only here. */
export function formatMoney(minor: number, currency = 'USD', locale = 'en'): string {
  const value = minor / 100;
  try {
    return new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-US', {
      style: 'currency',
      currency,
      maximumFractionDigits: 2
    }).format(value);
  } catch {
    return `${value.toFixed(2)} ${currency}`;
  }
}

export function bpsOf(amount: number, bps: number): number {
  if (!Number.isInteger(amount) || amount <= 0) return 0;
  if (!Number.isInteger(bps) || bps <= 0) return 0;
  return Math.floor((amount * bps) / 10_000);
}
