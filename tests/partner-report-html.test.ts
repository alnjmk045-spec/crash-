import { describe, expect, it } from 'vitest';
import { partnerReportHtml } from '@/lib/partner/report-html';

const rows = [
  {
    code: 'QA1',
    username: 'أحمد مصطفى',
    email: 'a@example.com',
    level: 'MANAGER',
    status: 'ACTIVE',
    parent: '',
    createdAt: '2026-12-01T09:15:00.000Z',
    clicks: 12,
    signups: 3,
    activeMembers: 2,
    pendingPoints: 400,
    paidPoints: 100
  },
  {
    code: 'QA2',
    username: 'سارة',
    email: 's@example.com',
    level: 'AGENT',
    status: 'SUSPENDED',
    parent: 'QA1',
    createdAt: '2026-12-02T09:15:00.000Z',
    clicks: 5,
    signups: 1,
    activeMembers: 1,
    pendingPoints: 0,
    paidPoints: 50
  }
];

describe('partner report print view', () => {
  const html = partnerReportHtml(rows, new Date('2026-12-07T10:00:00.000Z'));

  it('is an RTL Arabic page set for A4 landscape', () => {
    expect(html).toContain('dir="rtl"');
    expect(html).toContain('size: A4 landscape');
  });

  it('keeps the Arabic names as they are', () => {
    expect(html).toContain('أحمد مصطفى');
    expect(html).toContain('سارة');
  });

  it('carries every column, so the printed page is complete', () => {
    for (const header of ['الكود', 'الشريك', 'البريد', 'المستوى', 'الحالة', 'الأب', 'زيارات', 'تسجيلات', 'نشطين', 'مستحق', 'مدفوع', 'تاريخ']) {
      expect(html).toContain(header);
    }
  });

  it('totals the numeric columns instead of leaving the reader to add them', () => {
    expect(html).toContain('<td class="num">17</td>');
    expect(html).toContain('<td class="num">4</td>');
    expect(html).toContain('<td class="num">400</td>');
    expect(html).toContain('<td class="num">150</td>');
  });

  it('translates level and status, and leaves an unknown one readable', () => {
    expect(html).toContain('مدير');
    expect(html).toContain('موقوف');
  });

  it('escapes markup coming from a username', () => {
    const risky = partnerReportHtml([{ ...rows[0], username: '<script>alert(1)</script>' }]);
    expect(risky).not.toContain('<script>alert(1)</script>');
    expect(risky).toContain('&lt;script&gt;');
  });

  it('says so when there are no partners instead of printing an empty table', () => {
    expect(partnerReportHtml([])).toContain('لا يوجد شركاء بعد');
  });
});
