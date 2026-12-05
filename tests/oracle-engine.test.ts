import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * The engine talks to the database and to a model provider. Both are mocked
 * here so the test can prove the two promises that matter:
 *
 *   * with no model key, ORACLE answers from the knowledge base and says so;
 *   * the assistant never claims an action, and a proposal cannot be approved
 *     by the person who wrote it.
 */

const state = vi.hoisted(() => ({
  proposal: null as null | { id: string; status: string; proposedBy: string | null; kind?: string; payload?: unknown },
  updates: [] as { where: { id: string }; data: Record<string, unknown> }[],
  created: [] as unknown[],
  balanceRequests: {} as Record<string, { id: string; status: string }>,
  payouts: {} as Record<string, { id: string; status: string }>
}));

vi.mock('@/lib/db', () => {
  const reject = () => Promise.reject(new Error('db unavailable in tests'));
  const prisma = {
    setting: { findMany: reject },
    user: { count: reject },
    video: { count: reject },
    game: { count: reject },
    helpArticle: { count: reject, findMany: reject },
    supportTicket: { count: reject, findMany: reject, create: reject, groupBy: async () => [] },
    report: { count: reject, groupBy: reject, findFirst: reject, findMany: reject },
    staffMember: { count: reject, findMany: async () => [], findUnique: reject },
    balanceRequest: { count: reject, findUnique: async (a: { where: { id: string } }) => state.balanceRequests[a.where.id] ?? null },
    payout: { count: reject, findUnique: async (a: { where: { id: string } }) => state.payouts[a.where.id] ?? null },
    staffRating: { groupBy: reject },
    staffReport: { findMany: reject },
    staffAttendance: { findMany: reject },
    providerLog: { count: reject },
    telegramSendLog: { count: reject },
    oracleConversation: {
      create: async (args: { data: unknown }) => {
        state.created.push(args.data);
        return { id: 'conv-1' };
      },
      update: reject,
      findUnique: reject
    },
    oracleMessage: { create: reject },
    oracleKnowledgeEntry: { findMany: reject },
    oracleAnalysis: { create: reject },
    oracleProposal: {
      findUnique: async () => state.proposal,
      update: async (args: { where: { id: string }; data: Record<string, unknown> }) => {
        state.updates.push(args);
        return { id: args.where.id, status: args.data.status, decidedBy: args.data.decidedBy, decidedAt: args.data.decidedAt };
      }
    }
  };
  return { prisma };
});

import { askOracle } from '@/lib/oracle/engine';
import { decideProposal, markProposalDone } from '@/lib/oracle/proposals';
import { coreEntries } from '@/lib/oracle/knowledge';
import { planTasks } from '@/lib/oracle/analyse';

beforeEach(() => {
  state.proposal = null;
  state.updates = [];
  state.created = [];
  state.balanceRequests = {};
  state.payouts = {};
  delete process.env.AI_API_KEY;
  delete process.env.OPENAI_API_KEY;
});

describe('askOracle without a provider', () => {
  it('answers from the knowledge base and marks the answer as fallback', async () => {
    const res = await askOracle({
      question: 'إزاي أكسب نقاط أسرع؟',
      audience: 'MEMBER',
      viewer: null,
      persist: false,
      entries: coreEntries()
    });

    expect(res.fallback).toBe(true);
    expect(res.live).toBe(false);
    expect(res.model).toBe('');
    expect(res.actionsPerformed).toEqual([]);
    expect(res.citations.length).toBeGreaterThan(0);
    expect(res.answer.length).toBeGreaterThan(20);
  });

  it('records nothing when persistence is off', async () => {
    await askOracle({ question: 'الحد الأدنى للتحويل؟', audience: 'MEMBER', viewer: null, persist: false, entries: coreEntries() });
    expect(state.created).toHaveLength(0);
  });

  it('turns a sensitive request into a proposal suggestion instead of acting', async () => {
    const res = await askOracle({
      question: 'ارفع رصيد المستخدم 500 نقطة',
      audience: 'STAFF',
      viewer: null,
      persist: false,
      entries: coreEntries()
    });

    expect(res.actionsPerformed).toEqual([]);
    expect(res.suggestedActions.some((a) => a.kind === 'proposal')).toBe(true);
    expect(res.answer).toMatch(/مبعملش|مش من صلاحياتي|محتاج موافقة/);
    expect(res.answer).not.toMatch(/تم (تنفيذ|إضافة|اعتماد)/);
  });

  it('is honest when it has nothing to quote', async () => {
    const res = await askOracle({
      question: 'qzxwvv',
      audience: 'MEMBER',
      viewer: null,
      persist: false,
      entries: coreEntries()
    });
    expect(res.answer).toContain('مش موجودة في قاعدة معرفة المنصة');
  });
});

describe('proposal decisions', () => {
  it('refuses anyone below the top administration', async () => {
    state.proposal = { id: 'p1', status: 'PENDING', proposedBy: 'someone-else' };
    await expect(
      decideProposal({ id: 'p1', decision: 'APPROVED', actor: { id: 'u1', isRoot: false, role: 'STAFF' } })
    ).rejects.toThrow(/للإدارة العليا|الإدارة العليا/);
    expect(state.updates).toHaveLength(0);
  });

  it('refuses to approve your own proposal', async () => {
    state.proposal = { id: 'p2', status: 'PENDING', proposedBy: 'root-1' };
    await expect(
      decideProposal({ id: 'p2', decision: 'APPROVED', actor: { id: 'root-1', isRoot: true, role: 'ROOT_ADMIN' } })
    ).rejects.toThrow(/انت كتبته/);
    expect(state.updates).toHaveLength(0);
  });

  it('records the decision of a different root admin', async () => {
    state.proposal = { id: 'p3', status: 'PENDING', proposedBy: 'root-1' };
    const result = await decideProposal({
      id: 'p3',
      decision: 'APPROVED',
      actor: { id: 'root-2', isRoot: true, role: 'ROOT_ADMIN' },
      note: 'ok'
    });
    expect(result.status).toBe('APPROVED');
    expect(state.updates[0]?.data.decidedBy).toBe('root-2');
  });

  it('refuses to decide twice', async () => {
    state.proposal = { id: 'p4', status: 'APPROVED', proposedBy: 'root-1' };
    await expect(
      decideProposal({ id: 'p4', decision: 'REJECTED', actor: { id: 'root-2', isRoot: true, role: 'ROOT_ADMIN' } })
    ).rejects.toThrow(/اتحسم/);
  });
});

describe('task planning', () => {
  it('presents suggestions, never assignments', async () => {
    const plan = await planTasks();
    expect(plan.note).toContain('اقتراحات');
    expect(plan.unassigned).toBe(0);
    expect(plan.suggestions).toHaveLength(0);
  });
});

describe('a proposal only reads as done when the real change exists', () => {
  const root = { id: 'root-2', isRoot: true, role: 'ROOT_ADMIN' };
  const row = (over: Partial<{ id: string; status: string; proposedBy: string | null; kind: string; payload: unknown }>) => ({
    id: 'x',
    status: 'APPROVED',
    proposedBy: 'root-1',
    kind: 'account_action',
    payload: {},
    ...over
  });

  it('refuses to mark done before it was approved', async () => {
    state.proposal = row({ id: 'd1', status: 'PENDING' });
    await expect(markProposalDone({ id: 'd1', actor: root, note: 'اتعمل في صفحة المستخدمين' })).rejects.toThrow(
      /قبل ما يتعتمد/
    );
  });

  it('requires a reference for the work that was done', async () => {
    state.proposal = row({ id: 'd2' });
    await expect(markProposalDone({ id: 'd2', actor: root, note: '  ' })).rejects.toThrow(/مرجع التنفيذ/);
  });

  it('refuses a money proposal with no request attached', async () => {
    state.proposal = row({ id: 'd3', kind: 'balance_change', payload: {} });
    await expect(markProposalDone({ id: 'd3', actor: root, note: 'تم في صفحة طلبات الرصيد' })).rejects.toThrow(
      /مش مربوط بطلب رصيد/
    );
  });

  it('refuses while the balance request is still pending', async () => {
    state.proposal = row({ id: 'd4', kind: 'balance_change', payload: { balanceRequestId: 'br-1' } });
    state.balanceRequests = { 'br-1': { id: 'br-1', status: 'PENDING' } };
    await expect(markProposalDone({ id: 'd4', actor: root, note: 'تم في صفحة طلبات الرصيد' })).rejects.toThrow(
      /لسه بانتظار موافقة/
    );
    expect(state.updates).toHaveLength(0);
  });

  it('records done once the balance request is decided, naming what it checked', async () => {
    state.proposal = row({ id: 'd5', kind: 'balance_change', payload: { balanceRequestId: 'br-2' } });
    state.balanceRequests = { 'br-2': { id: 'br-2', status: 'APPROVED' } };

    const result = await markProposalDone({ id: 'd5', actor: root, note: 'اتعتمد الطلب' });
    expect(result.status).toBe('DONE');
    expect(result.verifiedAgainst).toContain('BalanceRequest br-2');
    expect(state.updates.at(-1)?.data.status).toBe('DONE');
  });

  it('accepts a plain note for a non-money proposal', async () => {
    state.proposal = row({ id: 'd6', kind: 'account_action' });
    const result = await markProposalDone({ id: 'd6', actor: root, note: 'اتحوّلت التذكرة لقسم الدعم الفني' });
    expect(result.status).toBe('DONE');
    expect(result.verifiedAgainst).toBeNull();
  });
});
