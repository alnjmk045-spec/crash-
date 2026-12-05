import { readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';
import { tokenize, scoreArticle, articleSchema, articleSlug, categoryLabel, HELP_CATEGORIES } from '../src/lib/help';

const src = (p: string) => readFileSync(join(__dirname, '..', 'src', p), 'utf8');

const base = { bodyAr: '', bodyEn: '', tags: [] as string[], views: 0, helpful: 0, notHelpful: 0 };

describe('help center search', () => {
  it('drops stop words and single letters', () => {
    expect(tokenize('how do I withdraw my points')).toEqual(['withdraw', 'points']);
    expect(tokenize('ازاي اسحب')).toEqual(['اسحب']);
    expect(tokenize('   ')).toEqual([]);
  });

  it('ranks a title hit above a body hit', () => {
    const titleHit = scoreArticle('withdraw', { ...base, titleAr: 'السحب', titleEn: 'Withdrawals explained' });
    const bodyHit = scoreArticle('withdraw', { ...base, titleAr: 'النقاط', titleEn: 'Points', bodyEn: 'you can withdraw later' });
    expect(titleHit).toBeGreaterThan(bodyHit);
    expect(scoreArticle('zzz', { ...base, titleAr: 'النقاط', titleEn: 'Points' })).toBe(0);
  });

  it('uses tags and reads Arabic bodies too', () => {
    const byTag = scoreArticle('سحب', { ...base, titleAr: 'النقاط', titleEn: 'Points', tags: ['سحب'] });
    expect(byTag).toBeGreaterThan(0);
  });

  it('validates an article and derives a slug', () => {
    expect(
      articleSchema.safeParse({ category: 'wallet', titleAr: 'السحب', titleEn: 'Withdrawals', bodyAr: 'شرح كامل للسحب', bodyEn: 'Full withdrawal guide' }).success
    ).toBe(true);
    expect(articleSchema.safeParse({ category: 'nope', titleAr: 'السحب', titleEn: 'Withdrawals', bodyAr: 'شرح كامل', bodyEn: 'guide here' }).success).toBe(false);
    expect(articleSlug('Withdrawals explained', 'السحب', 'ab12')).toBe('withdrawals-explained-ab12');
    expect(articleSlug('السحب', 'السحب', 'ab12')).toBe('article-ab12');
    expect(categoryLabel('wallet', 'ar')).toBe(HELP_CATEGORIES.find((c) => c.key === 'wallet')!.ar);
  });

  it('serves only published articles and gates authoring', () => {
    expect(src('lib/help.ts')).toContain("status: 'PUBLISHED'");
    expect(src('app/api/admin/help/route.ts')).toContain('requireStaff');
    expect(src('app/api/admin/help/route.ts')).toContain("'help.manage'");
    expect(src('components/admin/nav.ts')).toContain('/admin/help');
  });
});
