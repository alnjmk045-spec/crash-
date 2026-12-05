import Link from 'next/link';
import { cookies } from 'next/headers';
import { prisma } from '@/lib/db';
import { requireStaffContext } from '@/lib/staff/guard';
import { canReadWholeRoster, departmentLabel, STAFF_DEPARTMENTS } from '@/lib/staff/registry';
import { cairoDateKey } from '@/lib/staff-daily';
import { isOnlineAt, isInShift, shiftSummaryAr } from '@/lib/shift';
import { EmptyState } from '@/components/v4/EmptyState';
import type { Lang } from '@/lib/i18n';

export const dynamic = 'force-dynamic';

/**
 * /staff/supervisor — the oversight board.
 *
 * Only for people who may read the whole roster; everyone else is sent back to
 * their own desk instead of seeing a half-empty board. Everything here is a
 * count computed from today's rows: who checked in, who reported, who is
 * online, and how each department stands. No target numbers are invented.
 */
export default async function SupervisorBoard() {
  const ctx = await requireStaffContext();
  const lang: Lang = cookies().get('fortress_lang')?.value === 'en' ? 'en' : 'ar';
  const ar = lang === 'ar';

  if (!canReadWholeRoster(ctx.actor)) {
    return (
      <EmptyState
        title={ar ? 'لوحة الإشراف مش من صلاحيتك' : 'The supervisor board is not yours'}
        description={
          ar
            ? 'اللوحة متاحة لمن يحمل صلاحية الإشراف أو أقسام الرقابة. الصلاحية بتتحقق على السيرفر.'
            : 'This board is for supervisor roles and oversight departments. The check runs on the server.'
        }
        action={
          <Link href="/staff" className="btn-outline">
            {ar ? 'رجوع للوحتي' : 'Back to my desk'}
          </Link>
        }
      />
    );
  }

  const today = cairoDateKey();
  const [staff, attendance, reports] = await Promise.all([
    prisma.staffMember
      .findMany({
        where: { active: true },
        select: {
          id: true,
          userId: true,
          department: true,
          title: true,
          user: { select: { username: true, lastActiveAt: true, shift: true, profile: { select: { displayName: true } } } }
        }
      })
      .catch(() => []),
    prisma.staffAttendance.findMany({ where: { dateKey: today }, select: { userId: true, checkInAt: true, checkOutAt: true } }).catch(() => []),
    prisma.staffReport.findMany({ where: { dateKey: today }, select: { authorId: true } }).catch(() => [])
  ]);

  const attended = new Map(attendance.map((a) => [a.userId, a]));
  const reported = new Set(reports.map((r) => r.authorId));
  const online = staff.filter((s) => isOnlineAt(s.user.lastActiveAt));
  const onShift = staff.filter((s) => isInShift(s.user.shift));
  const missingReports = staff.filter((s) => !reported.has(s.userId));

  const byDept = STAFF_DEPARTMENTS.map((d) => {
    const members = staff.filter((s) => s.department === d.key);
    return {
      ...d,
      headcount: members.length,
      checkedIn: members.filter((m) => attended.has(m.userId)).length,
      reported: members.filter((m) => reported.has(m.userId)).length,
      online: members.filter((m) => isOnlineAt(m.user.lastActiveAt)).length
    };
  }).filter((d) => d.headcount > 0);

  const ratings = await prisma.staffRating
    .groupBy({ by: ['staffId'], where: { createdAt: { gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) } }, _avg: { rating: true }, _count: { _all: true } })
    .catch(() => [] as { staffId: string; _avg: { rating: number | null }; _count: { _all: number } }[]);
  const ratingByUser = new Map(ratings.map((r) => [r.staffId, r]));
  const leaderboard = staff
    .map((s) => ({ s, r: ratingByUser.get(s.userId) }))
    .filter((x) => x.r && x.r._count._all > 0)
    .sort((a, b) => (b.r!._avg.rating ?? 0) - (a.r!._avg.rating ?? 0))
    .slice(0, 8);

  return (
    <div className="space-y-5">
      <div className="v4-stagger grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { ar: 'الموظفون النشطون', en: 'Active staff', value: staff.length },
          { ar: 'متصل الآن', en: 'Online now', value: online.length },
          { ar: 'داخل مواعيد العمل', en: 'Inside hours', value: onShift.length },
          { ar: 'سجّلوا حضورهم', en: 'Checked in today', value: attended.size }
        ].map((s) => (
          <div key={s.en} className="panel p-4">
            <p className="text-[10px] font-extrabold uppercase tracking-[0.22em] text-white/55">{ar ? s.ar : s.en}</p>
            <p className="v4-num mt-2 text-2xl font-bold text-gold-100">{s.value}</p>
          </div>
        ))}
      </div>

      <section className="panel overflow-hidden">
        <div className="border-b border-white/[0.06] p-4">
          <p className="v4-eyebrow">{ar ? 'حضور اليوم' : 'Today'}</p>
          <p className="muted mt-1 text-[11px]">{today}</p>
        </div>
        {staff.length === 0 ? (
          <EmptyState compact title={ar ? 'لا يوجد موظفون نشطون' : 'No active staff'} />
        ) : (
          <div className="staff-scroll">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-[10px] uppercase tracking-[0.18em] text-white/50">
                <th scope="col" className="p-3 text-start font-bold">{ar ? 'الموظف' : 'Staff'}</th>
                <th scope="col" className="p-3 text-start font-bold">{ar ? 'القسم' : 'Department'}</th>
                <th scope="col" className="p-3 text-start font-bold">{ar ? 'الحضور' : 'In'}</th>
                <th scope="col" className="p-3 text-start font-bold">{ar ? 'التقرير' : 'Report'}</th>
              </tr>
            </thead>
            <tbody>
              {staff.map((s) => {
                const a = attended.get(s.userId);
                return (
                  <tr key={s.id} className="border-t border-white/[0.05]">
                    <td className="p-3">
                      <span className="block text-[12.5px] text-white/80">{s.user.profile?.displayName || s.user.username}</span>
                      <span className="block text-[10.5px] text-white/50">{s.title || '—'}</span>
                    </td>
                    <td className="p-3 text-[11.5px] text-white/50">{departmentLabel(s.department, lang)}</td>
                    <td className="v4-num p-3 text-[11.5px] text-white/55" dir="ltr">
                      {a
                        ? `${new Date(a.checkInAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}${
                            a.checkOutAt ? ` → ${new Date(a.checkOutAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}` : ''
                          }`
                        : '—'}
                    </td>
                    <td className="p-3">
                      {reported.has(s.userId) ? (
                        <span className="chip chip-gold">{ar ? 'تم' : 'sent'}</span>
                      ) : (
                        <span className="chip">{ar ? 'لم يُسلّم' : 'due'}</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          </div>
        )}
      </section>

      <section className="panel p-5">
        <p className="v4-eyebrow">{ar ? 'حالة الأقسام' : 'Departments'}</p>
        {byDept.length === 0 ? (
          <EmptyState compact title={ar ? 'لا أقسام بها موظفون' : 'No staffed departments'} />
        ) : (
          <ul className="mt-3 space-y-2">
            {byDept.map((d) => (
              <li key={d.key} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-2.5">
                <Link href={`/staff/departments/${d.key}`} className="text-[13px] font-semibold text-white/80 hover:text-gold-200">
                  {ar ? d.ar : d.en}
                </Link>
                <span className="v4-num text-[11.5px] text-white/40" dir="ltr">
                  {d.headcount} · in {d.checkedIn} · reports {d.reported} · online {d.online}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="panel p-5">
        <p className="v4-eyebrow">{ar ? 'أعلى تقييم — ٣٠ يومًا' : 'Top rated — 30 days'}</p>
        {leaderboard.length === 0 ? (
          <EmptyState
            compact
            title={ar ? 'لا تقييمات عملاء في آخر ٣٠ يومًا' : 'No customer ratings in the last 30 days'}
            description={ar ? 'الترتيب يظهر بعد أول تقييم حقيقي.' : 'The ranking appears once a real rating exists.'}
          />
        ) : (
          <ol className="mt-3 space-y-2">
            {leaderboard.map((row, i) => (
              <li key={row.s.id} className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-[13px] text-white/75">
                  <span className="v4-num w-5 text-white/50">{i + 1}</span>
                  {row.s.user.profile?.displayName || row.s.user.username}
                </span>
                <span className="v4-num text-[12px] text-gold-100" dir="ltr">
                  {(row.r!._avg.rating ?? 0).toFixed(1)} · {row.r!._count._all}
                </span>
              </li>
            ))}
          </ol>
        )}
      </section>

      <section className="panel p-5">
        <p className="v4-eyebrow">{ar ? 'لم يسلّموا تقرير اليوم' : 'Report still due'}</p>
        {missingReports.length === 0 ? (
          <p className="mt-2 text-[13px] text-jade-400">{ar ? 'كل الموظفين سلّموا تقريرهم اليوم.' : 'Everyone submitted today.'}</p>
        ) : (
          <ul className="mt-3 flex flex-wrap gap-2">
            {missingReports.map((s) => (
              <li key={s.id} className="chip">
                {s.user.profile?.displayName || s.user.username}
              </li>
            ))}
          </ul>
        )}
        <p className="mt-3 text-[10.5px] text-white/45">
          {ar ? 'مواعيد العمل: ' : 'Working hours: '}
          {staff.length > 0 ? shiftSummaryAr(staff[0].user.shift) : '—'}
        </p>
      </section>
    </div>
  );
}
