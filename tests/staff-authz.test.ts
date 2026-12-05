import { readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';
import { staffWorkspaceState } from '../src/lib/staff/registry';

/**
 * Authorization fixes from the audit, pinned so they cannot be undone quietly.
 *
 * The unit tests cover the rule; the source assertions cover the wiring, because
 * these bugs were wiring bugs — the rule was right and one caller forgot it.
 */

const read = (...parts: string[]) => readFileSync(join(__dirname, '..', ...parts), 'utf8');

describe('a deactivated staff row loses the workspace', () => {
  it('decides the three states the same way for the guard and the API', () => {
    expect(staffWorkspaceState({ active: true }, false)).toBe('ok');
    expect(staffWorkspaceState({ active: false }, false)).toBe('inactive');
    expect(staffWorkspaceState(null, false)).toBe('no_row');
    expect(staffWorkspaceState(undefined, false)).toBe('no_row');
  });

  it('exempts root in every state', () => {
    expect(staffWorkspaceState(null, true)).toBe('ok');
    expect(staffWorkspaceState({ active: false }, true)).toBe('ok');
  });

  it('is applied by the page guard, with a reason the page can explain', () => {
    const guard = read('src', 'lib', 'staff', 'guard.ts');
    expect(guard).toContain('staffWorkspaceState');
    expect(guard).toContain('/staff/unavailable?reason=inactive');
    expect(guard).toContain('/staff/unavailable?reason=no_row');
  });

  it('is applied by the shared API context, before any route reads data', () => {
    const api = read('src', 'lib', 'staff', 'api.ts');
    expect(api).toContain('staffWorkspaceState');
    expect(api).toContain('STAFF_INACTIVE');
    expect(api).toContain('NOT_STAFF');
    // The check must come before the actor is handed to a handler.
    expect(api.indexOf('staffWorkspaceState')).toBeLessThan(api.indexOf('return {'));
  });

  it('is explained in plain words on the page it lands on', () => {
    const page = read('src', 'app', 'staff', 'unavailable', 'page.tsx');
    expect(page).toContain("searchParams?.reason === 'inactive'");
    expect(page).toContain('موقوف');
  });
});

describe('a direct-message notice survives for its recipient', () => {
  it('reads membership before deciding a direct channel is readable', () => {
    const route = read('src', 'app', 'api', 'staff', 'notifications', 'route.ts');
    expect(route).toContain('staffChannelMember.findMany');
    const membershipAt = route.indexOf('staffChannelMember.findMany');
    const decideAt = route.indexOf('channelAccess(');
    expect(membershipAt).toBeGreaterThan(-1);
    expect(decideAt).toBeGreaterThan(membershipAt);
    expect(route).toContain('memberOf.has(c.id)');
  });
});

describe('HR actions leave an audit trail', () => {
  const cases: [string, string, string][] = [
    ['promotions', 'staff_promotion', 'promotion_apply'],
    ['warnings', 'staff_warning', 'warning_issue'],
    ['leave', 'staff_leave', 'leave_decision'],
    ['reviews', 'staff_review', 'review_share']
  ];

  for (const [route, targetType, kind] of cases) {
    it(`${route} records who did what`, () => {
      const src = read('src', 'app', 'api', 'staff', route, 'route.ts');
      expect(src).toContain("from '@/lib/audit'");
      expect(src).toContain('await audit({');
      expect(src).toContain(`targetType: '${targetType}'`);
      expect(src).toContain(`kind: '${kind}'`);
      expect(src).toContain('actorId: ctx.userId');
    });
  }
});

describe('the two write endpoints are rate limited', () => {
  it('limits chat sends per person', () => {
    const src = read('src', 'app', 'api', 'staff', 'chat', 'route.ts');
    expect(src).toContain("checkRateLimit(`staff-chat:${ctx.userId}`");
  });

  it('limits leave requests per person', () => {
    const src = read('src', 'app', 'api', 'staff', 'leave', 'route.ts');
    expect(src).toContain("checkRateLimit(`staff-leave:${ctx.userId}`");
  });
});

describe('review visibility states its identity rule', () => {
  it('refuses a stranger by name, not by an empty result', () => {
    const src = read('src', 'app', 'api', 'staff', 'reviews', 'route.ts');
    expect(src).toContain('userId !== ctx.userId && !ctx.reviewer && !ctx.overseer');
  });
});
