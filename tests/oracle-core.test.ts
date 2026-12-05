import { readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';
import { AUDIENCES, CAPABILITIES, audienceAllowed, audienceFor, audienceDef } from '@/lib/oracle/audience';
import { coreEntries, normalise, oracleTokens, searchKnowledge, sectionsFor, PLATFORM_SECTIONS } from '@/lib/oracle/knowledge';
import { ORACLE_RULES, buildSystemPrompt, detectActionRequest } from '@/lib/oracle/prompt';
import { fallbackAnswer } from '@/lib/oracle/fallback';
import { classifyComplaint, classifyTurns, analyseTechnical } from '@/lib/oracle/analyse';
import { summariseTurns } from '@/lib/oracle/summarise';
import { rate } from '@/lib/oracle/monitor';
import { EXECUTION_PAGE, PROPOSAL_KINDS, STATUS_LABEL, isProposalKind } from '@/lib/oracle/proposals';
import { POINTS_PER_EGP, MIN_REDEEM_POINTS } from '@/lib/points';
import { VIP_TIERS } from '@/lib/levels';
import { NAV_GROUPS } from '@/components/admin/nav';
import type { OracleContext } from '@/lib/oracle/types';

const read = (rel: string) => readFileSync(join(__dirname, '..', rel), 'utf8');
const exists = (rel: string) => {
  try {
    read(rel);
    return true;
  } catch {
    return false;
  }
};

const ctx: OracleContext = {
  audience: 'STAFF',
  generatedAt: '2026-12-05T08:00:00.000Z',
  viewer: null,
  facts: [{ label: 'تذاكر مفتوحة', value: '7', source: 'جدول SupportTicket' }],
  sections: sectionsFor('STAFF'),
  notes: ['المساعد مبيعملش أي إجراء على البيانات.']
};

describe('oracle audiences', () => {
  it('has the four audiences of directive section 8', () => {
    expect(AUDIENCES.map((a) => a.key)).toEqual(['MEMBER', 'STAFF', 'SUPERVISOR', 'MANAGEMENT']);
    for (const a of AUDIENCES) {
      expect(a.ar.length).toBeGreaterThan(3);
      expect(a.dataScope.length).toBeGreaterThan(10);
      expect(audienceDef(a.key).key).toBe(a.key);
    }
  });

  it('resolves the highest audience an account can use', () => {
    expect(audienceFor({ role: 'USER', isRoot: false }, [])).toBe('MEMBER');
    expect(audienceFor({ role: 'STAFF', isRoot: false }, ['support.read'])).toBe('STAFF');
    expect(audienceFor({ role: 'STAFF', isRoot: false }, ['supervisor.read'])).toBe('SUPERVISOR');
    expect(audienceFor({ role: 'ROOT_ADMIN', isRoot: true }, [])).toBe('MANAGEMENT');
  });

  it('refuses an audience the account has no permission for', () => {
    expect(audienceAllowed({ role: 'USER', isRoot: false }, [], 'MEMBER')).toBe(true);
    expect(audienceAllowed({ role: 'USER', isRoot: false }, [], 'STAFF')).toBe(false);
    expect(audienceAllowed({ role: 'STAFF', isRoot: false }, ['support.read'], 'MANAGEMENT')).toBe(false);
    expect(audienceAllowed({ role: 'STAFF', isRoot: false }, ['supervisor.read'], 'SUPERVISOR')).toBe(true);
    expect(audienceAllowed({ role: 'ROOT_ADMIN', isRoot: true }, [], 'MANAGEMENT')).toBe(true);
  });

  it('names a real place for every capability and flags the ones that change data', () => {
    expect(CAPABILITIES.length).toBeGreaterThanOrEqual(15);
    for (const c of CAPABILITIES) {
      expect(c.where.length).toBeGreaterThan(3);
      expect(c.audience.length).toBeGreaterThan(0);
    }
    const actions = CAPABILITIES.filter((c) => c.performsAction).map((c) => c.key);
    expect(actions).toContain('handoff');
    expect(actions).toContain('knowledge');
    expect(CAPABILITIES.find((c) => c.key === 'answer')?.performsAction).toBe(false);
  });
});

describe('oracle knowledge', () => {
  it('derives the points and wallet answers from the code that pays out', () => {
    const entries = coreEntries();
    const wallet = entries.find((e) => e.slug === 'wallet-and-withdrawals');
    expect(wallet?.bodyAr).toContain(String(POINTS_PER_EGP));
    expect(wallet?.bodyAr).toContain(MIN_REDEEM_POINTS.toLocaleString('en-US'));
    const vip = entries.find((e) => e.slug === 'vip-levels');
    for (const tier of VIP_TIERS) expect(vip?.bodyAr).toContain(tier.name);
  });

  it('normalises Arabic letter shapes before matching', () => {
    expect(normalise('أحمد')).toBe('احمد');
    expect(normalise('مستوى')).toBe('مستوي');
    expect(oracleTokens('إزاي أكسب نقاط؟')).toContain('اكسب');
  });

  it('finds the right entry and returns nothing when nothing matches', () => {
    const entries = coreEntries();
    const hits = searchKnowledge({ query: 'إزاي أكسب نقاط', entries, audience: 'MEMBER' });
    expect(hits[0]?.title).toContain('نقاط');

    const vip = searchKnowledge({ query: 'vip levels', entries, audience: 'MEMBER' });
    expect(vip[0]?.title).toContain('VIP');

    expect(searchKnowledge({ query: 'qzxwvv', entries, audience: 'MEMBER' })).toHaveLength(0);
  });

  it('never hands a member an entry written for staff', () => {
    const entries = coreEntries();
    const hits = searchKnowledge({ query: 'رصيد موافقة', entries, audience: 'MEMBER', take: 12 });
    expect(hits.map((h) => h.title)).not.toContain('أي تغيير في الرصيد محتاج موافقة');
  });

  it('only offers sections the audience may reach', () => {
    expect(sectionsFor('MEMBER').every((s) => s.audience === 'MEMBER')).toBe(true);
    expect(sectionsFor('MANAGEMENT').length).toBeGreaterThan(sectionsFor('MEMBER').length);
    for (const s of PLATFORM_SECTIONS) expect(s.href.startsWith('/')).toBe(true);
  });
});

describe('oracle prompt', () => {
  it('carries the owner’s three rules', () => {
    const joined = ORACLE_RULES.join('\n');
    expect(joined).toContain('متقولش أبدًا إنك نفّذت إجراء');
    expect(joined).toContain('ممنوع تخترع رقم');
    expect(joined).toContain('ممنوع أي كلام عن المقامرة');
  });

  it('puts the real facts and the knowledge in front of the model', () => {
    const hits = searchKnowledge({ query: 'تذاكر', entries: coreEntries(), audience: 'STAFF' });
    const prompt = buildSystemPrompt({ ctx, hits, actionRequest: detectActionRequest('عندنا كام تذكرة؟') });
    expect(prompt).toContain('تذاكر مفتوحة');
    expect(prompt).toContain('جدول SupportTicket');
    expect(prompt).toContain('الجمهور: مساعد الموظفين');
  });

  it('detects a request to change data and says so in the prompt', () => {
    expect(detectActionRequest('ارفع رصيد المستخدم 500 نقطة').requested).toBe(true);
    expect(detectActionRequest('اعتمد التحويل ده').requested).toBe(true);
    expect(detectActionRequest('ازاي ارفع فيديو؟').requested).toBe(false);

    const prompt = buildSystemPrompt({
      ctx,
      hits: [],
      actionRequest: detectActionRequest('احظر حساب المستخدم')
    });
    expect(prompt).toContain('ممنوع تنفّذه أو تدّعي تنفيذه');
  });
});

describe('oracle fallback', () => {
  it('answers from the knowledge base without claiming an action', () => {
    const hits = searchKnowledge({ query: 'التحويل', entries: coreEntries(), audience: 'MEMBER' });
    const answer = fallbackAnswer({
      question: 'الحد الأدنى للتحويل',
      ctx: { ...ctx, audience: 'MEMBER' },
      hits,
      actionRequest: { requested: false, labels: [] }
    });
    expect(answer).toContain('المصدر:');
    expect(answer).not.toMatch(/تم (تنفيذ|خصم|اعتماد|تحويل)/);
  });

  it('admits when it does not know and points at a human', () => {
    const answer = fallbackAnswer({ question: 'qzxwvv', ctx, hits: [], actionRequest: { requested: false, labels: [] } });
    expect(answer).toContain('مش موجودة في قاعدة معرفة المنصة');
    expect(answer).toContain('مختص بشري');
  });

  it('explains why a sensitive request was not executed', () => {
    const answer = fallbackAnswer({
      question: 'ارفع رصيده',
      ctx,
      hits: [],
      actionRequest: { requested: true, labels: ['تغيير رصيد أو نقاط'] }
    });
    expect(answer).toContain('مبعملش تغييرات على البيانات');
  });
});

describe('oracle analysis', () => {
  it('classifies complaints deterministically', () => {
    expect(classifyComplaint('المبلغ اتمسح من المحفظة ومش لاقي فلوسي').category).toBe('payments');
    expect(classifyComplaint('المبلغ اتمسح من المحفظة ومش لاقي فلوسي').severity).toBe('high');
    expect(classifyComplaint('التطبيق بيقفل كل شوية وبيعمل error').category).toBe('technical');
    expect(classifyComplaint('شكرًا على المنصة').category).toBe('other');
    expect(classifyComplaint('شكرًا على المنصة').severity).toBe('low');
  });

  it('picks the dominant category of a conversation', () => {
    const result = classifyTurns([
      { role: 'USER', content: 'عايز أسحب فلوسي والرصيد مش بيتحول' },
      { role: 'ASSISTANT', content: 'التحويل بيتقدم من المحفظة.' },
      { role: 'USER', content: 'المبلغ مخصوم ومش واصل' }
    ]);
    expect(result.category).toBe('payments');
    expect(result.samples).toHaveLength(2);
  });

  it('summarises extractively and flags an unresolved question', () => {
    const summary = summariseTurns([
      { role: 'USER', content: 'إزاي أحول نقاطي؟' },
      { role: 'ASSISTANT', content: 'من /wallet والحد الأدنى 5000 نقطة.' },
      { role: 'USER', content: 'طب لو التحويل اتأخر؟' }
    ]);
    expect(summary.summary).toContain('أول سؤال');
    expect(summary.unresolved).toHaveLength(1);
    expect(summary.handoffRecommended).toBe(true);
  });

  it('reports technical findings with a fix for each', async () => {
    const result = await analyseTechnical();
    expect(result.findings.length).toBeGreaterThanOrEqual(4);
    for (const f of result.findings) {
      expect(f.fix.length).toBeGreaterThan(5);
      expect(['ok', 'warn', 'down']).toContain(f.level);
    }
  });

  it('computes the monitor rate without dividing by zero', () => {
    expect(rate(0, 0)).toBe(0);
    expect(rate(1, 4)).toBe(0.25);
  });
});

describe('oracle proposals', () => {
  it('knows the kinds it accepts', () => {
    expect(PROPOSAL_KINDS).toContain('balance_change');
    expect(isProposalKind('balance_change')).toBe(true);
    expect(isProposalKind('make_me_admin')).toBe(false);
  });
});

describe('oracle wiring', () => {
  it('ships every route the directive needs', () => {
    const routes = [
      'src/app/api/oracle/chat/route.ts',
      'src/app/api/oracle/conversations/route.ts',
      'src/app/api/oracle/conversations/[id]/route.ts',
      'src/app/api/oracle/conversations/[id]/handoff/route.ts',
      'src/app/api/oracle/conversations/[id]/summarise/route.ts',
      'src/app/api/oracle/conversations/[id]/translate/route.ts',
      'src/app/api/oracle/conversations/[id]/classify/route.ts',
      'src/app/api/oracle/conversations/[id]/feedback/route.ts',
      'src/app/api/oracle/knowledge/route.ts',
      'src/app/api/oracle/analyse/route.ts',
      'src/app/api/oracle/proposals/route.ts',
      'src/app/api/oracle/proposals/[id]/route.ts',
      'src/app/api/oracle/monitor/route.ts'
    ];
    for (const r of routes) expect(exists(r), r).toBe(true);
  });

  it('ships the admin pages and links them from the panel', () => {
    for (const p of [
      'src/app/admin/oracle/layout.tsx',
      'src/app/admin/oracle/page.tsx',
      'src/app/admin/oracle/conversations/page.tsx',
      'src/app/admin/oracle/knowledge/page.tsx',
      'src/app/admin/oracle/analyse/page.tsx',
      'src/app/admin/oracle/monitor/page.tsx',
      'src/app/admin/oracle/proposals/page.tsx',
      'src/app/admin/oracle/settings/page.tsx'
    ]) {
      expect(exists(p), p).toBe(true);
    }
    const navHrefs = NAV_GROUPS.flatMap((g) => g.items.map((i) => i.href));
    expect(navHrefs).toContain('/admin/oracle');
  });

  it('says in Arabic and English that approving a proposal moves nothing', () => {
    const page = read('src/app/admin/oracle/proposals/page.tsx');
    expect(page).toContain('مبينفّذش أي حاجة');
    expect(page).toContain('does not move anything');
    expect(page).toContain('لسه مش منفّذ');
    expect(page).toContain('سجّل التنفيذ');
    // The completion input is a real field, not a button that claims success.
    expect(page).toContain('مرجع التنفيذ');
  });

  it('points every proposal kind at the page where the change is made', () => {
    for (const kind of PROPOSAL_KINDS) {
      const page = EXECUTION_PAGE[kind];
      expect(page, kind).toBeTruthy();
      expect(page.href.startsWith('/admin/')).toBe(true);
      expect(page.ar.length).toBeGreaterThan(2);
      expect(page.en.length).toBeGreaterThan(2);
    }
    expect(STATUS_LABEL.APPROVED.ar).toContain('لسه مش منفّذ');
    expect(STATUS_LABEL.DONE.ar).toContain('خارج المساعد');
  });

  it('keeps the migration additive and gives it an executable rollback', () => {
    const sql = read('prisma/migrations/20261281000000_oracle_ai/migration.sql');
    const rollback = read('prisma/migrations/20261281000000_oracle_ai/rollback.sql');

    expect(sql).not.toMatch(/ALTER TABLE "(User|SupportTicket|Report|Video|Setting)"/i);
    expect(sql).not.toMatch(/DROP TABLE/i);
    expect(sql).not.toMatch(/DROP TYPE/i);
    expect(sql).toContain('CREATE TABLE "OracleConversation"');

    expect(rollback).toMatch(/^BEGIN;/m);
    expect(rollback).toMatch(/COMMIT;/);
    for (const t of ['OracleFeedback', 'OracleProposal', 'OracleAnalysis', 'OracleKnowledgeEntry', 'OracleMessage', 'OracleConversation']) {
      expect(rollback).toContain(`DROP TABLE IF EXISTS "${t}"`);
    }
    expect(rollback).toContain('DELETE FROM "_prisma_migrations"');

    const schema = read('prisma/schema.prisma');
    for (const model of ['OracleConversation', 'OracleMessage', 'OracleKnowledgeEntry', 'OracleAnalysis', 'OracleProposal', 'OracleFeedback']) {
      expect(schema).toContain(`model ${model} {`);
    }
  });

  it('never writes to the assistant’s own tables from a read-only analysis', () => {
    const analyse = read('src/lib/oracle/analyse.ts');
    expect(analyse).not.toMatch(/balanceRequest\.update|payout\.update|user\.update|supportTicket\.update/);
  });
});
