import { readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';
import { EXECUTION_PAGE, PROPOSAL_KINDS } from '@/lib/oracle/proposals';

const read = (rel: string) => readFileSync(join(__dirname, '..', rel), 'utf8');

describe('ORACLE conversation log filters', () => {
  it('filters by audience and by text over the title and the stored messages', () => {
    const lib = read('src/lib/oracle/conversations.ts');
    expect(lib).toContain('audience?: string');
    expect(lib).toContain('title: { contains: q');
    expect(lib).toContain('messages: { some: { content: { contains: q');
  });

  it('passes the filters from the request through to the query', () => {
    const route = read('src/app/api/oracle/conversations/route.ts');
    expect(route).toContain("url.searchParams.get('audience')");
    expect(route).toContain("url.searchParams.get('q')");
    expect(route).toContain('status, audience, q');
  });

  it('keeps the filter inside what the caller is allowed to read', () => {
    const route = read('src/app/api/oracle/conversations/route.ts');
    // A non-oversight caller is still scoped to their own conversations.
    expect(route).toContain("scope === 'all' && !isOversight(actor)");
    expect(route).toContain('userId: actor.user.id, status, audience, q');
  });

  it('shows a filtered-empty message that does not claim the log is empty', () => {
    const page = read('src/app/admin/oracle/conversations/page.tsx');
    expect(page).toContain('مفيش محادثة مطابقة للفلتر');
    expect(page).toContain('EMPTY_STATES.conversations');
  });
});

describe('ORACLE task suggestion to proposal', () => {
  it('raises a task_assignment proposal, which is a known kind with a real page', () => {
    expect(PROPOSAL_KINDS).toContain('task_assignment');
    expect(EXECUTION_PAGE.task_assignment.href).toBe('/admin/tickets');
  });

  it('sends the suggestion provenance with the proposal', () => {
    const page = read('src/app/admin/oracle/analyse/page.tsx');
    expect(page).toContain("kind: 'task_assignment'");
    expect(page).toContain("source: 'oracle_task_plan'");
    expect(page).toContain('department: s.department');
    expect(page).toContain('suggestedOwner: s.suggestedOwner');
    expect(page).toContain('reason: s.reason');
  });

  it('says in the proposal itself that no ticket was assigned', () => {
    const page = read('src/app/admin/oracle/analyse/page.tsx');
    expect(page).toContain('ORACLE لم يسند أي تذكرة');
    expect(page).toContain('سجّل اقتراح توزيع (مش إسناد)');
  });

  it('shows where the proposal came from, and only for that source', () => {
    const page = read('src/app/admin/oracle/proposals/page.tsx');
    expect(page).toContain("p.payload?.source !== 'oracle_task_plan'");
    expect(page).toContain('اتعمل من اقتراح توزيع مهام قسم');
    expect(page).toContain('مفيش تذكرة اتسندت');
  });

  it('creates the proposal through the existing route, which changes nothing', () => {
    const route = read('src/app/api/oracle/proposals/route.ts');
    expect(route).toContain('createProposal');
    expect(route).toContain('مفيش أي تغيير اتنفّذ على المنصة');
  });
});
