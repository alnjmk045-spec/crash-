import Link from 'next/link';
import { cookies } from 'next/headers';
import { prisma } from '@/lib/db';
import { requireStaffContext } from '@/lib/staff/guard';
import { canReviewPeople, departmentLabel } from '@/lib/staff/registry';
import { SEVERITY_LABEL, LEAVE_KIND_LABEL, LEAVE_STATUS_LABEL, REVIEW_STATUS_LABEL } from '@/lib/staff/hr';
import { EmptyState } from '@/components/v4/EmptyState';
import type { Lang } from '@/lib/i18n';

export const dynamic = 'force-dynamic';

/**
 * /staff/people/[userId] — the employee profile.
 *
 * Visible to the person themselves and to people-reviewers; anyone else gets an
 * explicit refusal. It is the one page where a person can see everything that
 * is recorded about their work: current role, history, warnings, shared
 * reviews, leave and open tasks. Nothing here is hidden from its subject.
 */
export default async function EmployeeProfile({ params }: { params: { userId: string } }) {
  const ctx = await requireStaffContext();
  const lang: Lang = cookies().get('fortress_lang')?.value === 'en' ? 'en' : 'ar';
  const ar = lang === 'ar';
  const userId = decodeURIComponent(params.userId);

  const isSelf = userId === ctx.user.id;
  const reviewer = canReviewPeople(ctx.actor);
  if (!isSelf && !reviewer) {
    return (
      <EmptyState
        title={ar ? 'ملف الموظف مش من صلاحيتك' : 'This employee profile is not yours'}
        description={
          ar
            ? 'ملف الموظف متاح لصاحبه ولمن لديه صلاحية مراجعة الأشخاص. التحقق بيتم على السيرفر.'
            : 'A profile is visible to its owner and to people-reviewers. The check runs on the server.'
        }
        action={
          <Link href="/staff" className="btn-outline">
            {ar ? 'رجوع للوحتي' : 'Back to my desk'}
          </Link>
        }
      />
    );
  }

  const [member, history, warnings, reviews, leave, tasks] = await Promise.all([
    prisma.staffMember.findUnique({
      where: { userId },
      select: {
        department: true,
        title: true,
        active: true,
        createdAt: true,
        user: { select: { username: true, createdAt: true, lastActiveAt: true, profile: { select: { displayName: true } } } }
      }
    }),
    prisma.staffWorkHistory.findMany({ where: { userId }, orderBy: { startedOn: 'desc' }, take: 50 }),
    prisma.staffWarning.findMany({ where: { userId }, orderBy: { createdAt: 'desc' }, take: 50, include: { issuedBy: { select: { username: true } } } }),
    prisma.staffReview.findMany({
      where: { userId, ...(isSelf ? { status: { in: ['shared', 'acknowledged'] } } : {}) },
      orderBy: { periodStart: 'desc' },
      take: 20,
      include: { reviewer: { select: { username: true } } }
    }),
    prisma.staffLeaveRequest.findMany({ where: { userId }, orderBy: { createdAt: 'desc' }, take: 20 }),
    prisma.staffTask.findMany({ where: { assigneeId: userId, status: { in: ['open', 'in_progress', 'blocked'] } }, take: 20 })
  ]);

  if (!member) {
    return <EmptyState title={ar ? 'لا يوجد سجل موظف لهذا الحساب' : 'No staff record for this account'} />;
  }

  const name = member.user.profile?.displayName || member.user.username;

  return (
    <div className="space-y-5">
      <section className="panel p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="v4-eyebrow">{ar ? 'ملف الموظف' : 'Employee profile'}</p>
            <h2 className="heading mt-2 text-xl">{name}</h2>
            <p className="muted mt-1 text-xs">
              {departmentLabel(member.department, lang)}
              {member.title ? ` · ${member.title}` : ''}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <span className={member.active ? 'chip chip-gold' : 'chip'}>
              {member.active ? (ar ? 'نشط' : 'active') : ar ? 'موقوف' : 'inactive'}
            </span>
            <span className="chip">
              {ar ? 'معنا من ' : 'joined '}
              <span dir="ltr">{new Date(member.user.createdAt).toLocaleDateString('en-GB')}</span>
            </span>
          </div>
        </div>
      </section>

      <section className="panel p-5">
        <p className="v4-eyebrow">{ar ? 'سجل العمل' : 'Work history'}</p>
        {history.length === 0 ? (
          <EmptyState compact title={ar ? 'لا سجل عمل بعد' : 'No work history yet'} description={ar ? 'يظهر السجل عند أول ترقية أو تسجيل يدوي من الموارد البشرية.' : 'History appears after a promotion or a manual entry by HR.'} />
        ) : (
          <ul className="mt-3 space-y-2">
            {history.map((h) => (
              <li key={h.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-2">
                <span className="text-[12.5px] text-white/80">
                  {h.title} · {departmentLabel(h.department, lang)}
                </span>
                <span className="v4-num text-[11px] text-white/35" dir="ltr">
                  {h.startedOn} → {h.endedOn ?? (ar ? 'الآن' : 'now')}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="panel p-5">
        <p className="v4-eyebrow">{ar ? 'الإنذارات' : 'Warnings'}</p>
        {warnings.length === 0 ? (
          <p className="mt-2 text-[13px] text-jade-400">{ar ? 'لا إنذارات مسجّلة.' : 'No warnings on record.'}</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {warnings.map((w) => (
              <li key={w.id} className="rounded-xl border border-amber-500/20 bg-amber-500/[0.05] p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[12.5px] font-semibold text-amber-200/90">
                    {SEVERITY_LABEL[w.severity as keyof typeof SEVERITY_LABEL]?.[ar ? 'ar' : 'en'] ?? w.severity}
                  </span>
                  <span className="v4-num text-[10.5px] text-white/30" dir="ltr">
                    {new Date(w.createdAt).toLocaleDateString('en-GB')}
                  </span>
                </div>
                <p className="mt-1 text-[12.5px] text-white/70">{w.reason}</p>
                <p className="mt-1 text-[10.5px] text-white/30">
                  {ar ? 'من ' : 'by '}
                  {w.issuedBy.username}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="panel p-5">
        <p className="v4-eyebrow">{ar ? 'مراجعات الأداء' : 'Performance reviews'}</p>
        {reviews.length === 0 ? (
          <EmptyState compact title={ar ? 'لا مراجعات مشتركة' : 'No reviews shared'} />
        ) : (
          <ul className="mt-3 space-y-2">
            {reviews.map((r) => (
              <li key={r.id} className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="v4-num text-[11.5px] text-white/50" dir="ltr">
                    {r.periodStart} → {r.periodEnd}
                  </span>
                  <span className="chip">{REVIEW_STATUS_LABEL[r.status as keyof typeof REVIEW_STATUS_LABEL]?.[ar ? 'ar' : 'en'] ?? r.status}</span>
                </div>
                <p className="v4-num mt-1 text-[12.5px] text-gold-100">
                  {ar ? 'التقييم العام: ' : 'Overall: '}
                  {r.overall ?? '—'}
                  /5
                </p>
                {r.strengths ? <p className="mt-1 text-[11.5px] text-white/55">{r.strengths}</p> : null}
                {isSelf && r.status === 'shared' ? (
                  <p className="mt-1 text-[10.5px] text-gold-200/70">
                    {ar ? 'الاطلاع على المراجعة متاح من صفحة المراجعات.' : 'You can acknowledge this review from the reviews list.'}
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="panel p-5">
        <p className="v4-eyebrow">{ar ? 'الإجازات والمهام' : 'Leave and tasks'}</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div>
            <p className="label">{ar ? 'آخر طلبات الإجازة' : 'Recent leave'}</p>
            {leave.length === 0 ? (
              <p className="mt-1 text-[12px] text-white/35">{ar ? 'لا طلبات.' : 'None.'}</p>
            ) : (
              <ul className="mt-1 space-y-1">
                {leave.slice(0, 5).map((l) => (
                  <li key={l.id} className="flex items-center justify-between gap-2 text-[11.5px] text-white/55">
                    <span>
                      {LEAVE_KIND_LABEL[l.kind as keyof typeof LEAVE_KIND_LABEL]?.[ar ? 'ar' : 'en'] ?? l.kind}
                    </span>
                    <span className="v4-num" dir="ltr">
                      {l.startDate} · {LEAVE_STATUS_LABEL[l.status as keyof typeof LEAVE_STATUS_LABEL]?.[ar ? 'ar' : 'en'] ?? l.status}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div>
            <p className="label">{ar ? 'مهام مفتوحة' : 'Open tasks'}</p>
            {tasks.length === 0 ? (
              <p className="mt-1 text-[12px] text-white/35">{ar ? 'لا مهام مفتوحة.' : 'None open.'}</p>
            ) : (
              <ul className="mt-1 space-y-1">
                {tasks.slice(0, 5).map((t) => (
                  <li key={t.id} className="truncate text-[11.5px] text-white/55">
                    {t.title}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
