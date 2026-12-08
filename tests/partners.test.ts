import { describe, expect, it } from 'vitest';
import {
  capCommission,
  DEFAULT_MONTHLY_CAP_POINTS,
  parseRates,
  remainingMonthlyAllowance,
  COMMISSIONABLE_REASONS,
  COMMISSION_RATES_BPS,
  commissionKey,
  commissionPoints,
  hashPart,
  MAX_COMMISSION_LEVELS,
  rateForLevel,
  subPartnerDepth,
  commissionPayable
} from '../src/lib/partners';

describe('commission rates', () => {
  it('pays three levels at 10 / 3 / 1 percent', () => {
    expect([...COMMISSION_RATES_BPS]).toEqual([1000, 300, 100]);
    expect(MAX_COMMISSION_LEVELS).toBe(3);
    expect(rateForLevel(1)).toBe(1000);
    expect(rateForLevel(2)).toBe(300);
    expect(rateForLevel(3)).toBe(100);
  });

  it('pays nothing below the first level or past the third', () => {
    expect(rateForLevel(0)).toBe(0);
    expect(rateForLevel(4)).toBe(0);
    expect(rateForLevel(-1)).toBe(0);
  });

  it('rounds commission down, never up', () => {
    expect(commissionPoints(1000, 1000)).toBe(100);
    expect(commissionPoints(999, 300)).toBe(29);
    expect(commissionPoints(0, 1000)).toBe(0);
    expect(commissionPoints(1000, 0)).toBe(0);
    expect(commissionPoints(-50, 1000)).toBe(0);
  });

  it('never pays a commission on money that was not earned', () => {
    for (const reason of ['SIGNUP_BONUS', 'ADMIN_ADJUSTMENT', 'REDEMPTION', 'COMMISSION', 'STORE_PURCHASE', 'STORE_REFUND', 'CASINO_WIN', 'REFERRAL']) {
      expect(COMMISSIONABLE_REASONS).not.toContain(reason);
    }
    expect(COMMISSIONABLE_REASONS).toContain('TASK_REWARD');
  });
});

describe('commission ledger keys', () => {
  it('keys one row per earning event per partner, so accrual is idempotent', () => {
    expect(commissionKey('led_1', 'p_1')).toBe('cm:led_1:p_1');
    expect(commissionKey('led_1', 'p_1')).toBe(commissionKey('led_1', 'p_1'));
    expect(commissionKey('led_1', 'p_2')).not.toBe(commissionKey('led_1', 'p_1'));
    expect(commissionKey('led_2', 'p_1')).not.toBe(commissionKey('led_1', 'p_1'));
  });
});

describe('monthly cap', () => {
  it('has a real default ceiling per partner per month', () => {
    expect(DEFAULT_MONTHLY_CAP_POINTS).toBe(50_000);
  });

  it('allows the rest of the month and then nothing', () => {
    expect(remainingMonthlyAllowance(0, 50_000)).toBe(50_000);
    expect(remainingMonthlyAllowance(49_900, 50_000)).toBe(100);
    expect(remainingMonthlyAllowance(50_000, 50_000)).toBe(0);
    expect(remainingMonthlyAllowance(60_000, 50_000)).toBe(0);
    expect(remainingMonthlyAllowance(0, 0)).toBe(0);
  });

  it('caps a row at the remaining allowance instead of paying it whole', () => {
    expect(capCommission(800, 100)).toBe(100);
    expect(capCommission(80, 100)).toBe(80);
    expect(capCommission(80, 0)).toBe(0);
    expect(capCommission(0, 100)).toBe(0);
  });

  it('reads rates from a setting and falls back on nonsense', () => {
    expect(parseRates('1000,300,100')).toEqual([1000, 300, 100]);
    expect(parseRates('500, 200')).toEqual([500, 200]);
    expect(parseRates('')).toEqual([1000, 300, 100]);
    expect(parseRates('abc')).toEqual([1000, 300, 100]);
    expect(parseRates('-5,99999')).toEqual([1000, 300, 100]);
  });
});

describe('partner hierarchy', () => {
  it('lets a director build two levels, a manager one, an agent none', () => {
    expect(subPartnerDepth('DIRECTOR')).toBe(2);
    expect(subPartnerDepth('MANAGER')).toBe(1);
    expect(subPartnerDepth('AGENT')).toBe(0);
  });

  it('hashes traffic tags without keeping the raw value', () => {
    const a = hashPart('1.2.3.4');
    expect(a).toBeTruthy();
    expect(a).not.toContain('1.2.3.4');
    expect(hashPart('1.2.3.4')).toBe(a);
    expect(hashPart('1.2.3.5')).not.toBe(a);
    expect(hashPart(null)).toBeNull();
  });
});

describe('who may still be paid after leaving', () => {
  it('pays a partner who stopped participating, holds a suspended one', () => {
    // Clause 9: leaving stops new accrual, not the commission already earned.
    expect(commissionPayable('ACTIVE')).toBe(true);
    expect(commissionPayable('WITHDRAWN')).toBe(true);
    expect(commissionPayable('SUSPENDED')).toBe(false);
    expect(commissionPayable('APPLIED')).toBe(false);
    expect(commissionPayable('REJECTED')).toBe(false);
  });
});
