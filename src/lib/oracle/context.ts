/**
 * The ground truth handed to ORACLE.
 *
 * Every number here is read from the database at question time and carries the
 * table it came from, so the assistant can quote it and the person reading the
 * answer can check it. A read that fails is dropped and reported as a missing
 * fact: the assistant then says it does not know, instead of inventing.
 *
 * Money is deliberately counted, never summed. The assistant does not do
 * arithmetic on balances and payouts; those live on their own pages.
 */

import type { User } from '@prisma/client';
import { prisma } from '@/lib/db';
import { REAL_MEMBER_EMAIL } from '@/lib/seed-accounts';
import { vipLevelForPoints, tierForLevel } from '@/lib/levels';
import { sectionsFor } from './knowledge';
import type { OracleAudience, OracleContext, OracleFact, OracleViewerBrief } from './types';

const DAY_MS = 24 * 60 * 60 * 1000;

export type OracleViewerInput = {
  user: Pick<User, 'id' | 'username' | 'role' | 'isRoot' | 'pointsBalance'>;
  displayName?: string | null;
  department?: string | null;
  permissions: string[];
};

async function count(
  fn: () => Promise<number>,
  label: string,
  source: string,
  notes: string[]
): Promise<OracleFact | null> {
  try {
    const value = await fn();
    return { label, value: value.toLocaleString('en-US'), source };
  } catch {
    notes.push(`تعذّر قراءة «${label}» الآن — الإجابة مش هتستخدم رقم تقديري.`);
    return null;
  }
}

function viewerBrief(v: OracleViewerInput): OracleViewerBrief {
  return {
    id: v.user.id,
    username: v.user.username,
    displayName: v.displayName || v.user.username,
    role: v.user.role,
    isRoot: Boolean(v.user.isRoot),
    department: v.department ?? null,
    permissions: v.permissions
  };
}

export async function buildOracleContext(args: {
  audience: OracleAudience;
  viewer?: OracleViewerInput | null;
}): Promise<OracleContext> {
  const notes: string[] = [];
  const facts: OracleFact[] = [];
  const since24h = new Date(Date.now() - DAY_MS);

  const push = (f: OracleFact | null) => {
    if (f) facts.push(f);
  };

  // ---- shared, member-safe counts
  push(
    await count(
      () => prisma.user.count({ where: { status: 'ACTIVE', email: REAL_MEMBER_EMAIL } }),
      'الأعضاء الحقيقيون النشطون',
      'جدول User — بدون حسابات التجربة (fortress.local)',
      notes
    )
  );
  push(
    await count(
      () => prisma.video.count({ where: { status: 'PUBLISHED' } }),
      'فيديوهات منشورة',
      'جدول Video',
      notes
    )
  );
  push(await count(() => prisma.game.count({ where: { active: true } }), 'ألعاب متاحة', 'جدول Game', notes));
  push(
    await count(
      () => prisma.helpArticle.count({ where: { status: 'PUBLISHED' } }),
      'مقالات مساعدة منشورة',
      'جدول HelpArticle',
      notes
    )
  );

  // ---- staff and above: operations queues
  if (args.audience !== 'MEMBER') {
    push(
      await count(
        () => prisma.supportTicket.count({ where: { status: { in: ['OPEN', 'PENDING_USER'] } } }),
        'تذاكر مفتوحة',
        'جدول SupportTicket',
        notes
      )
    );
    push(
      await count(
        () => prisma.supportTicket.count({ where: { status: { in: ['OPEN', 'PENDING_USER'] }, assigneeId: null } }),
        'تذاكر بدون مسؤول',
        'جدول SupportTicket — assigneeId فارغ',
        notes
      )
    );
    push(
      await count(
        () =>
          prisma.supportTicket.count({
            where: { status: { in: ['OPEN', 'PENDING_USER'] }, createdAt: { lt: since24h } }
          }),
        'تذاكر أقدم من 24 ساعة ولسه مفتوحة',
        'جدول SupportTicket — createdAt',
        notes
      )
    );
    push(await count(() => prisma.report.count({ where: { status: 'OPEN' } }), 'بلاغات مفتوحة', 'جدول Report', notes));
    push(
      await count(() => prisma.staffMember.count({ where: { active: true } }), 'موظفون نشطون', 'جدول StaffMember', notes)
    );
  }

  // ---- supervisor and above: approvals and quality
  if (args.audience === 'SUPERVISOR' || args.audience === 'MANAGEMENT') {
    push(
      await count(
        () => prisma.balanceRequest.count({ where: { status: 'PENDING' } }),
        'طلبات رصيد تنتظر موافقة',
        'جدول BalanceRequest',
        notes
      )
    );
    push(
      await count(
        () => prisma.payout.count({ where: { status: 'REQUESTED' } }),
        'طلبات صرف تنتظر مراجعة',
        'جدول Payout',
        notes
      )
    );
    try {
      const rated = await prisma.supportTicket.findMany({
        where: { rating: { not: null }, ratedAt: { gte: new Date(Date.now() - 30 * DAY_MS) } },
        select: { rating: true }
      });
      const values = rated.map((r) => r.rating).filter((r): r is number => typeof r === 'number');
      if (values.length > 0) {
        const avg = values.reduce((a, b) => a + b, 0) / values.length;
        facts.push({
          label: 'متوسط تقييم الدعم (30 يوم)',
          value: `${avg.toFixed(1)} / 5 من ${values.length} تذكرة مقيّمة`,
          source: 'جدول SupportTicket — rating'
        });
      } else {
        facts.push({
          label: 'متوسط تقييم الدعم (30 يوم)',
          value: 'مفيش تذاكر مقيّمة في آخر 30 يوم',
          source: 'جدول SupportTicket — rating'
        });
      }
    } catch {
      notes.push('تعذّر قراءة تقييمات الدعم الآن.');
    }
  }

  // ---- the person in front of the assistant
  if (args.viewer) {
    const level = vipLevelForPoints(args.viewer.user.pointsBalance);
    const tier = tierForLevel(level);
    facts.push({
      label: 'رصيد صاحب المحادثة',
      value: `${args.viewer.user.pointsBalance.toLocaleString('en-US')} نقطة`,
      source: 'جدول User — الحساب الحالي فقط'
    });
    facts.push({
      label: 'مستواه',
      value: tier ? `${tier.name} (VIP ${level})` : 'لسه مفيش مستوى VIP',
      source: 'جدول User + سلّم VIP في الكود'
    });
  }

  notes.push('الأرقام المالية (المبالغ والتحويلات) مش بتتحسب هنا — بتتقرأ من صفحاتها الرسمية.');
  notes.push('المساعد مبيعملش أي إجراء على البيانات: لا تغيير رصيد، لا اعتماد، لا حظر، لا إرسال إشعارات.');

  return {
    audience: args.audience,
    generatedAt: new Date().toISOString(),
    viewer: args.viewer ? viewerBrief(args.viewer) : null,
    facts,
    sections: sectionsFor(args.audience),
    notes
  };
}
