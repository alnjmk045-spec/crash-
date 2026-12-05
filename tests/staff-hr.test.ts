import { readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';
import {
  LEAVE_KINDS,
  LEAVE_STATUSES,
  PROMOTION_STATUSES,
  REVIEW_STATUSES,
  TASK_PRIORITIES,
  TASK_STATUSES,
  WARNING_SEVERITIES,
  canAssignTask,
  canCancelLeave,
  canDecideLeave,
  canIssueWarning,
  canMoveTask,
  canReviewPerson,
  leaveDays,
  leaveDecisionSchema,
  leaveRequestSchema,
  overallFromScores,
  rangesOverlap,
  reviewSchema,
  reviewVisibleTo,
  taskSchema
} from '../src/lib/staff/hr';
import { channelAccess, dmKey, type ChannelRow } from '../src/lib/staff/chat';
import type { StaffActor } from '../src/lib/staff/registry';

const actor = (over: Partial<StaffActor> = {}): StaffActor => ({
  isRoot: false,
  department: 'technical_support',
  permissions: [],
  ...over
});

const channel = (over: Partial<ChannelRow> = {}): ChannelRow => ({
  id: 'ch-1',
  key: 'technical_support',
  kind: 'department',
  department: 'technical_support',
  titleAr: 'الدعم الفني',
  titleEn: 'Technical support',
  active: true,
  ...over
});

describe('leave rules', () => {
  it('counts inclusive days across a month boundary', () => {
    expect(leaveDays('2026-12-30', '2027-01-02')).toBe(4);
    expect(leaveDays('2026-12-05', '2026-12-05')).toBe(1);
    expect(leaveDays('2026-12-05', '2026-12-01')).toBe(0);
  });

  it('detects overlapping ranges', () => {
    const a = { startDate: '2026-12-10', endDate: '2026-12-14' };
    expect(rangesOverlap(a, { startDate: '2026-12-14', endDate: '2026-12-20' })).toBe(true);
    expect(rangesOverlap(a, { startDate: '2026-12-15', endDate: '2026-12-20' })).toBe(false);
    expect(rangesOverlap(a, { startDate: '2026-12-01', endDate: '2026-12-09' })).toBe(false);
  });

  it('validates a request: real dates, correct order, sane length', () => {
    const ok = leaveRequestSchema.safeParse({ kind: 'annual', startDate: '2026-12-10', endDate: '2026-12-12', reason: 'سفر عائلي' });
    expect(ok.success).toBe(true);
    expect(leaveRequestSchema.safeParse({ kind: 'annual', startDate: '2026-12-12', endDate: '2026-12-10', reason: 'سفر عائلي' }).success).toBe(false);
    expect(leaveRequestSchema.safeParse({ kind: 'holiday', startDate: '2026-12-10', endDate: '2026-12-11', reason: 'سفر عائلي' }).success).toBe(false);
    expect(leaveRequestSchema.safeParse({ kind: 'annual', startDate: '2026-01-01', endDate: '2026-12-31', reason: 'سفر عائلي' }).success).toBe(false);
    expect(leaveRequestSchema.safeParse({ kind: 'annual', startDate: '10/12/2026', endDate: '2026-12-12', reason: 'سفر' }).success).toBe(false);
  });

  it('refuses self-decisions and decisions on a settled request', () => {
    const reviewer = actor({ permissions: ['staff.manage'] });
    expect(canDecideLeave(reviewer, 'me', { userId: 'other', status: 'pending' }, true)).toBe(true);
    expect(canDecideLeave(reviewer, 'me', { userId: 'me', status: 'pending' }, true)).toBe(false);
    expect(canDecideLeave(reviewer, 'me', { userId: 'other', status: 'approved' }, true)).toBe(false);
    expect(canDecideLeave(actor(), 'me', { userId: 'other', status: 'pending' }, false)).toBe(false);
  });

  it('lets only the requester cancel, and only while pending', () => {
    expect(canCancelLeave('me', { userId: 'me', status: 'pending' })).toBe(true);
    expect(canCancelLeave('me', { userId: 'other', status: 'pending' })).toBe(false);
    expect(canCancelLeave('me', { userId: 'me', status: 'approved' })).toBe(false);
  });

  it('keeps the vocabularies closed', () => {
    expect(LEAVE_KINDS).toEqual(['annual', 'sick', 'unpaid', 'emergency']);
    expect(LEAVE_STATUSES).toContain('pending');
    expect(WARNING_SEVERITIES).toEqual(['notice', 'warning', 'final']);
    expect(PROMOTION_STATUSES).toContain('applied');
    expect(REVIEW_STATUSES).toEqual(['draft', 'shared', 'acknowledged']);
    expect(TASK_STATUSES).toEqual(['open', 'in_progress', 'blocked', 'done', 'cancelled']);
    expect(TASK_PRIORITIES).toEqual(['low', 'normal', 'high', 'urgent']);
    expect(leaveDecisionSchema.safeParse({ id: 'x', decision: 'approved' }).success).toBe(true);
    expect(leaveDecisionSchema.safeParse({ id: 'x', decision: 'maybe' }).success).toBe(false);
  });
});

describe('people rules', () => {
  it('never lets anyone issue a warning about themselves', () => {
    expect(canIssueWarning(actor({ isRoot: true }), 'me', 'me', true)).toBe(false);
    expect(canIssueWarning(actor({ permissions: ['staff.manage'] }), 'me', 'other', true)).toBe(true);
    expect(canIssueWarning(actor(), 'me', 'other', false)).toBe(false);
  });

  it('never lets anyone review themselves', () => {
    expect(canReviewPerson(actor({ isRoot: true }), 'me', 'me', true)).toBe(false);
    expect(canReviewPerson(actor({ permissions: ['staff.manage'] }), 'me', 'other', true)).toBe(true);
  });

  it('averages only the scores that were filled in', () => {
    expect(overallFromScores({ quality: 4, punctuality: 5, teamwork: null, initiative: null })).toBe(5);
    expect(overallFromScores({ quality: 3, punctuality: 3, teamwork: 3, initiative: 4 })).toBe(3);
    expect(overallFromScores({})).toBeNull();
  });

  it('hides a draft review from its subject but shows a shared one', () => {
    expect(reviewVisibleTo('subject', { userId: 'subject', reviewerId: 'rev', status: 'draft' }, false)).toBe(false);
    expect(reviewVisibleTo('subject', { userId: 'subject', reviewerId: 'rev', status: 'shared' }, false)).toBe(true);
    expect(reviewVisibleTo('rev', { userId: 'subject', reviewerId: 'rev', status: 'draft' }, false)).toBe(true);
    expect(reviewVisibleTo('stranger', { userId: 'subject', reviewerId: 'rev', status: 'shared' }, false)).toBe(false);
  });

  it('rejects scores outside 1-5 and periods that run backwards', () => {
    expect(reviewSchema.safeParse({ userId: 'u', periodStart: '2026-11-01', periodEnd: '2026-11-30', quality: 6 }).success).toBe(false);
    expect(reviewSchema.safeParse({ userId: 'u', periodStart: '2026-11-01', periodEnd: '2026-11-30', quality: 0 }).success).toBe(false);
    expect(reviewSchema.safeParse({ userId: 'u', periodStart: '2026-11-01', periodEnd: '2026-11-30', quality: 4 }).success).toBe(true);
  });
});

describe('task rules', () => {
  it('requires a real title and a known priority', () => {
    expect(taskSchema.safeParse({ title: 'x', assigneeId: 'u' }).success).toBe(false);
    expect(taskSchema.safeParse({ title: 'تحديث دليل القسم', assigneeId: 'u', priority: 'whenever' }).success).toBe(false);
    expect(taskSchema.safeParse({ title: 'تحديث دليل القسم', assigneeId: 'u' }).success).toBe(true);
  });

  it('scopes assignment to a department board the actor can open', () => {
    expect(canAssignTask(actor({ department: 'technical_support' }), 'technical_support', true)).toBe(true);
    expect(canAssignTask(actor({ department: 'technical_support' }), 'finance_review', false)).toBe(false);
    expect(canAssignTask(actor({ isRoot: true }), 'finance_review', false)).toBe(true);
  });

  it('lets the assignee move their task, or a manager', () => {
    expect(canMoveTask('me', { assigneeId: 'me' }, false)).toBe(true);
    expect(canMoveTask('me', { assigneeId: 'other' }, false)).toBe(false);
    expect(canMoveTask('me', { assigneeId: 'other' }, true)).toBe(true);
  });
});

describe('internal chat scoping', () => {
  it('lets a member read and post in their own department channel', () => {
    const d = channelAccess(channel(), actor(), false);
    expect(d.allowed).toBe(true);
    expect(d.canPost).toBe(true);
    expect(d.audience).toBe('members_and_oversight');
  });

  it('refuses another department’s channel outright', () => {
    const d = channelAccess(channel(), actor({ department: 'finance_review' }), false);
    expect(d.allowed).toBe(false);
    expect(d.reason).toBe('not_member');
    expect(d.canPost).toBe(false);
  });

  it('lets oversight read every department channel but not speak as that team', () => {
    const d = channelAccess(channel(), actor({ department: 'management_supervisor', permissions: ['supervisor.read'] }), false);
    expect(d.allowed).toBe(true);
    expect(d.canPost).toBe(false);
  });

  it('lets root post anywhere', () => {
    const d = channelAccess(channel(), actor({ isRoot: true, department: null }), false);
    expect(d.allowed).toBe(true);
    expect(d.canPost).toBe(true);
  });

  it('keeps a direct channel to its two participants', () => {
    const dm = channel({ kind: 'direct', department: null, key: 'dm:a:b' });
    expect(channelAccess(dm, actor(), true).allowed).toBe(true);
    const outsider = channelAccess(dm, actor({ isRoot: true }), false);
    expect(outsider.allowed).toBe(false);
    expect(outsider.audience).toBe('participants');
  });

  it('lets everyone read announcements and only staff.manage post', () => {
    const announce = channel({ kind: 'announce', department: null, key: 'announcements' });
    expect(channelAccess(announce, actor(), false).allowed).toBe(true);
    expect(channelAccess(announce, actor(), false).canPost).toBe(false);
    expect(channelAccess(announce, actor({ permissions: ['staff.manage'] }), false).canPost).toBe(true);
  });

  it('refuses an inactive channel even to a member', () => {
    expect(channelAccess(channel({ active: false }), actor(), false).allowed).toBe(false);
  });

  it('builds a direct key that does not depend on who starts it', () => {
    expect(dmKey('b', 'a')).toBe(dmKey('a', 'b'));
    expect(dmKey('a', 'b')).toBe('dm:a:b');
  });
});

describe('chat history when someone moves department', () => {
  // The case that actually happens: a person posts on Thursday, moves on
  // Friday. Access follows the CURRENT department; the message stays where it
  // was posted and stays readable by whoever can read that channel now.
  const tech = channel({ id: 'ch-tech', key: 'technical_support', department: 'technical_support' });

  it('refuses the person who left, without touching the history', () => {
    const movedAway = actor({ department: 'finance_review' });
    expect(channelAccess(tech, movedAway, false).allowed).toBe(false);
  });

  it('shows the old message to whoever joined the department later', () => {
    const movedIn = actor({ department: 'technical_support' });
    expect(channelAccess(tech, movedIn, false).allowed).toBe(true);
    // Access has no author dimension: the decision does not look at who wrote
    // what, so a message from a person who has since left is still readable.
    expect(channelAccess(tech, movedIn, false).canPost).toBe(true);
  });

  it('scopes message reads by channel only, never by the author’s department', () => {
    const src = readFileSync(join(__dirname, '..', 'src', 'lib', 'staff', 'chat.ts'), 'utf8');
    expect(src).toContain('where: { channelId }');
    expect(src).not.toMatch(/author:\s*\{\s*department/);
    expect(src).not.toContain('author: { department');
  });
});

describe('the review form stays behind the API', () => {
  const panel = readFileSync(join(__dirname, '..', 'src', 'components', 'staff', 'ReviewPanel.tsx'), 'utf8');

  it('is a client component that never touches the database', () => {
    expect(panel).toMatch(/^'use client';/);
    expect(panel).not.toContain("from '@/lib/db'");
    expect(panel).toContain('/api/staff/reviews');
  });

  it('offers sharing only for a draft and acknowledgement only to the subject', () => {
    expect(panel).toContain("r.status === 'draft'");
    expect(panel).toContain("r.status === 'shared'");
    expect(panel).toContain('isSelf &&');
    expect(panel).toContain('canReview && !isSelf');
  });

  it('is the reviews surface on the employee profile', () => {
    const profile = readFileSync(join(__dirname, '..', 'src', 'app', 'staff', 'people', '[userId]', 'page.tsx'), 'utf8');
    expect(profile).toContain('ReviewPanel');
    expect(profile).toContain('canReview={reviewer}');
  });
});
