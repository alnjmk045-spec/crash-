import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { POINTS_VALUE_AR, POINTS_VALUE_EN } from '../src/lib/copy/points-value';

/**
 * The site used to say two things at once: points convert to earnings at a
 * stated rate, and cash withdrawal is disabled. Every page that mentions the
 * value now reads from one place, and these tests hold that.
 */
const PAGES = [
  'src/app/page.tsx',
  'src/app/faq/page.tsx',
  'src/app/invite/page.tsx',
  'src/app/games/page.tsx',
  'src/app/terms/page.tsx'
];

describe('points value copy', () => {
  it('states the rate, the minimum, and that withdrawal is paused', () => {
    expect(POINTS_VALUE_AR).toContain('100 نقطة = 1 جنيه');
    expect(POINTS_VALUE_AR).toContain('5,000 نقطة');
    expect(POINTS_VALUE_AR).toContain('السحب متوقف');
    expect(POINTS_VALUE_AR).toContain('وضع التشغيل الحقيقي');
    expect(POINTS_VALUE_EN).toContain('100 points = 1 EGP');
    expect(POINTS_VALUE_EN).toContain('5,000 points');
    expect(POINTS_VALUE_EN).toContain('withdrawals are paused');
  });

  it('never promises a review step or a payout', () => {
    for (const text of [POINTS_VALUE_AR, POINTS_VALUE_EN]) {
      expect(text).not.toMatch(/مراجع|قيد المراجعة|review/i);
      expect(text).not.toMatch(/اطلب الصرف|request a payout/i);
    }
  });

  it('every page that mentions the value reads it from the shared copy', () => {
    for (const page of PAGES) {
      const src = readFileSync(page, 'utf8');
      expect(src, page).toContain('POINTS_VALUE_');
    }
  });

  it('the old money phrasing is gone from the member pages', () => {
    for (const page of PAGES) {
      const src = readFileSync(page, 'utf8');
      expect(src, page).not.toContain('حوّلها فلوس');
      expect(src, page).not.toContain('تحوّلها لأرباح من المحفظة');
    }
    const wallet = readFileSync('src/app/wallet/WalletClient.tsx', 'utf8');
    expect(wallet).not.toContain('اطلب الصرف من تبويب');
  });
});
