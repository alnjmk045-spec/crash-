import { readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';
import { isInternalHref, assertInternalHref, dayKey, groupByDay, favoriteSchema, historySchema, HISTORY_KEEP } from '../src/lib/library';

const src = (p: string) => readFileSync(join(__dirname, '..', 'src', p), 'utf8');

describe('favorites and history links', () => {
  it('accepts internal routes only', () => {
    expect(isInternalHref('/v/abc')).toBe(true);
    expect(isInternalHref('/community/post/1?x=1')).toBe(true);
    expect(isInternalHref('https://evil.example')).toBe(false);
    expect(isInternalHref('//evil.example')).toBe(false);
    expect(isInternalHref('javascript:alert(1)')).toBe(false);
    expect(isInternalHref('/ok\\bad')).toBe(false);
    expect(() => assertInternalHref('javascript:alert(1)')).toThrow();
  });

  it('validates the payloads', () => {
    expect(favoriteSchema.safeParse({ kind: 'video', targetId: 'v1', title: 't', href: '/v/v1' }).success).toBe(true);
    expect(favoriteSchema.safeParse({ kind: 'nope', targetId: 'v1', title: 't', href: '/v/v1' }).success).toBe(false);
    expect(historySchema.safeParse({ kind: 'space', targetId: 's1', title: 't', href: '/community/groups/x' }).success).toBe(true);
  });

  it('groups by local day and keeps the list capped', () => {
    const now = new Date('2026-12-05T12:00:00Z');
    expect(dayKey(new Date('2026-12-05T08:00:00Z'), now)).toBe('today');
    expect(dayKey(new Date('2026-12-04T08:00:00Z'), now)).toBe('yesterday');
    expect(dayKey(new Date('2026-11-20T08:00:00Z'), now)).toBe('2026-11-20');
    const groups = groupByDay(
      [
        { viewedAt: new Date('2026-12-05T08:00:00Z') },
        { viewedAt: new Date('2026-12-04T08:00:00Z') },
        { viewedAt: new Date('2026-12-04T09:00:00Z') }
      ],
      now
    );
    expect(groups[0].day).toBe('today');
    expect(groups[1].items).toHaveLength(2);
    expect(HISTORY_KEEP).toBe(200);
  });

  it('keeps both lists private to the member', () => {
    expect(src('app/api/favorites/route.ts')).toContain('requireUser');
    expect(src('app/api/history/route.ts')).toContain('requireUser');
    expect(src('lib/library.ts')).toContain('userId_kind_targetId');
  });
});
