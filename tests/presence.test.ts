import { describe, expect, it } from 'vitest';
import { presenceView } from '../src/lib/presence';

const now = Date.parse('2026-12-03T12:00:00Z');
const ago = (ms: number) => new Date(now - ms).toISOString();
describe('presenceView', () => {
  it('online within 3 minutes', () => {
    expect(presenceView(ago(30_000), now)).toEqual({ online: true, label: 'متصل الآن' });
    expect(presenceView(ago(119_000), now).online).toBe(true);
  });
  it('offline labels', () => {
    expect(presenceView(ago(4 * 60_000), now)).toEqual({ online: false, label: 'آخر ظهور منذ 4 دقائق' });
    expect(presenceView(ago(2 * 60_000), now).label).toBe('آخر ظهور منذ دقيقتين');
    expect(presenceView(ago(15 * 60_000), now).label).toBe('آخر ظهور منذ 15 دقيقة');
    expect(presenceView(ago(3 * 3600_000), now).label).toBe('آخر ظهور منذ 3 ساعات');
    expect(presenceView(ago(2 * 86400_000), now).label).toBe('آخر ظهور منذ يومين');
  });
  it('never seen', () => {
    expect(presenceView(null, now)).toEqual({ online: false, label: 'لم يظهر بعد' });
  });
});
