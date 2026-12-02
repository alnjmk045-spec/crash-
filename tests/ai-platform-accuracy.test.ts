import { describe, expect, it } from 'vitest';
import { fallbackAnswer, type PlatformContext } from '../src/lib/ai';

const context: PlatformContext = {
  users: 10,
  videos: 20,
  creators: 3,
  games: 6,
  gameTitles: ['لعبة تجريبية'],
  casinoEnabled: true,
  gamesEnabled: true,
  payoutsEnabled: false,
  viewer: null
};

describe('FORTRESS assistant platform accuracy', () => {
  it('does not promise cash withdrawals while payouts are disabled', () => {
    const answer = fallbackAnswer('إزاي أسحب فلوسي من المحفظة؟', context);
    expect(answer).toContain('السحب النقدي معطّل حاليًا');
    expect(answer).not.toContain('اطلب التحويل من نفس الصفحة');
  });

  it('explains that redeemable points are not the same as cash payout availability', () => {
    const answer = fallbackAnswer('إزاي أجمع نقاط وأحوّلها لفلوس؟', context);
    expect(answer).toContain('السحب النقدي متوقف حاليًا');
  });
});
