import { readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';

const root = join(__dirname, '..');
const read = (rel: string) => readFileSync(join(root, rel), 'utf8');

describe('club review screens say what an empty list means', () => {
  const club = read('src/app/admin/club/page.tsx');

  it('has an empty state on the deposits tab', () => {
    expect(club).toContain('لا توجد طلبات إيداع');
    expect(club).toContain('deposits.length === 0');
  });

  it('has an empty state on the withdrawals tab', () => {
    expect(club).toContain('لا توجد طلبات سحب');
    expect(club).toContain('withdrawals.length === 0');
  });
});

describe('the alerts centre draws icons instead of emoji', () => {
  const alerts = read('src/app/admin/alerts/page.tsx');

  it('uses the shared SVG icon set', () => {
    expect(alerts).toContain("import { ICON } from '@/components/admin/nav';");
    expect(alerts).toContain('ICON.coins');
    expect(alerts).toContain('<path d={card.icon} />');
    expect(alerts).toContain('<path d={meta.icon} />');
  });

  it('leaves no emoji that can render as a tofu box', () => {
    // Any emoji in this file is a glyph the device may not have.
    expect(alerts).not.toMatch(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u);
  });
});

describe('the 404 page does not mix the two languages on one line', () => {
  const notFound = read('src/app/not-found.tsx');

  it('keeps the English sentence on its own line', () => {
    expect(notFound).not.toContain('· The page you are looking for');
    expect(notFound).toContain('dir="ltr"');
    expect(notFound).toContain('الرابط الذي تبحث عنه غير متاح أو تم نقله.');
  });
});
