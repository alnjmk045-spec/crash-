import { describe, expect, it } from 'vitest';
import { readFileSync, existsSync } from 'fs';
import { makeLinkCode, LINK_CODE_ALPHABET, LINK_CODE_LENGTH } from '@/lib/telegram';

const source = (p: string) => readFileSync(p, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

/**
 * A code that grants access must come from the crypto source. Math.random is a
 * fast pseudo-random stream whose state can be recovered from its own output,
 * and both of these codes are handed to the member who generated them.
 */
describe('codes that grant or attribute come from the crypto source', () => {
  it('the telegram link code is crypto random, ten characters, from its own alphabet', () => {
    const code = makeLinkCode();
    expect(code).toHaveLength(LINK_CODE_LENGTH);
    expect(LINK_CODE_LENGTH).toBe(10);
    for (const ch of code) expect(LINK_CODE_ALPHABET).toContain(ch);

    // 200 draws, all different: a stream that repeats this quickly is not a
    // credential generator.
    const seen = new Set(Array.from({ length: 200 }, () => makeLinkCode()));
    expect(seen.size).toBe(200);

    const telegram = source('src/lib/telegram.ts');
    expect(telegram).toMatch(/from 'node:crypto'/);
    expect(telegram).toMatch(/randomInt\(LINK_CODE_ALPHABET\.length\)/);
  });

  it('the referral code is crypto random too', () => {
    const referral = source('src/lib/referral.ts');
    expect(referral).toMatch(/from 'node:crypto'/);
    expect(referral).toMatch(/randomInt\(ALPHABET\.length\)/);
  });

  it('no code generator reaches for Math.random', () => {
    // Only the generators: other Math.random uses in the repo (a demo board, a
    // random pick of a live ad) are not credentials.
    for (const file of ['src/lib/referral.ts', 'src/lib/telegram.ts']) {
      expect(source(file), file).not.toMatch(/Math\.random/);
    }
  });

  it('guesses are counted per telegram account, not left unlimited', () => {
    const webhook = source('src/app/api/telegram/webhook/route.ts');
    expect(webhook).toMatch(/tg-link-attempt:\$\{fromId\}/);
    expect(webhook).toMatch(/checkRateLimit\(`tg-link-attempt/);
    // Both doors: /start with a code and /link with a code.
    expect(webhook.match(/tg-link-attempt/g)?.length).toBeGreaterThanOrEqual(2);
  });

  it('codes issued before the fix are cleared rather than left redeemable', () => {
    const file = 'prisma/migrations/20270102050000_invalidate_telegram_link_codes/migration.sql';
    expect(existsSync(file)).toBe(true);
    const sql = readFileSync(file, 'utf8');
    expect(sql).toMatch(/SET "telegramLinkCode" = NULL/);
    expect(sql).toMatch(/WHERE "telegramLinkCode" IS NOT NULL/);
  });
});
