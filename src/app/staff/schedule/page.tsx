import Link from 'next/link';
import { cookies } from 'next/headers';
import { prisma } from '@/lib/db';
import { requireStaffContext } from '@/lib/staff/guard';
import { canManageShifts, departmentLabel } from '@/lib/staff/registry';
import { isInShift, isOnlineAt, shiftSummaryAr, ONLINE_WINDOW_MIN } from '@/lib/shift';
import type { Lang } from '@/lib/i18n';

export const dynamic = 'force-dynamic';

const DAYS_AR = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

/**
 * /staff/schedule — my working hours, read from StaffShift.
 *
 * A missing row means "no fixed hours", which is a real state, not an empty
 * screen: the page says so and explains that access is unrestricted until a
 * supervisor sets a window.
 */
export default async function SchedulePage() {
  const ctx = await requireStaffContext();
  const lang: Lang = cookies().get('fortress_lang')?.value === 'en' ? 'en' : 'ar';
  const ar = lang === 'ar';

  const shift = await prisma.staffShift.findUnique({ where: { userId: ctx.user.id } }).catch(() => null);
  const within = isInShift(shift);
  const online = await prisma.user
    .findUnique({ where: { id: ctx.user.id }, select: { lastActiveAt: true } })
    .then((u) => isOnlineAt(u?.lastActiveAt))
    .catch(() => false);
  const canEdit = canManageShifts(ctx.actor);

  const fmt = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

  return (
    <div className="space-y-5">
      <section className="panel p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="v4-eyebrow">{ar ? 'مواعيد العمل' : 'Working hours'}</p>
            <h2 className="heading mt-2 text-lg">{shiftSummaryAr(shift)}</h2>
            <p className="muted mt-1 text-xs">
              {ar ? 'التوقيت المحلي: أفريقيا/القاهرة.' : 'Local time: Africa/Cairo.'}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <span className={within ? 'chip chip-gold' : 'chip'}>
              {within ? (ar ? 'داخل مواعيد العمل' : 'Inside hours') : ar ? 'خارج مواعيد العمل' : 'Outside hours'}
            </span>
            <span className={online ? 'chip chip-gold' : 'chip'}>
              <span
                className={online ? 'v4-live' : 'inline-block h-1.5 w-1.5 rounded-full bg-white/25'}
                aria-hidden="true"
              />
              {online ? (ar ? 'متصل' : 'online') : ar ? 'غير متصل' : 'offline'}
            </span>
          </div>
        </div>
      </section>

      <section className="panel p-5">
        <p className="v4-eyebrow">{ar ? 'الأسبوع' : 'The week'}</p>
        <div className="mt-3 grid grid-cols-4 gap-1.5 sm:grid-cols-7">
          {DAYS_AR.map((label, idx) => {
            const on = Boolean(shift?.active && shift.days.includes(idx));
            return (
              <div
                key={label}
                className={`rounded-xl border px-1 py-3 text-center ${
                  on ? 'border-gold-500/40 bg-gold-500/[0.08]' : 'border-white/[0.06] bg-white/[0.02]'
                }`}
              >
                <p className={`text-[10.5px] font-bold ${on ? 'text-gold-100' : 'text-white/55'}`}>{label}</p>
                <p className="v4-num mt-1 text-[10px] text-white/40" dir="ltr">
                  {on && shift ? `${fmt(shift.startMin)}` : '—'}
                </p>
                <p className="v4-num text-[10px] text-white/40" dir="ltr">
                  {on && shift ? `${fmt(shift.endMin)}` : ''}
                </p>
              </div>
            );
          })}
        </div>
        <p className="mt-3 text-[10.5px] leading-relaxed text-white/50">
          {ar
            ? `«متصل» تعني نشاطًا داخل آخر ${ONLINE_WINDOW_MIN} دقائق.`
            : `"Online" means activity within the last ${ONLINE_WINDOW_MIN} minutes.`}
        </p>
      </section>

      <section className="panel p-5">
        <p className="v4-eyebrow">{ar ? 'من يعدّل المواعيد' : 'Who changes this'}</p>
        <p className="mt-2 text-[13px] leading-relaxed text-white/60">
          {ar
            ? 'المواعيد يضبطها المشرف أو المسؤول من لوحة الإشراف، وليست من هنا، حتى لا يعدّل أحد مواعيده بنفسه.'
            : 'A supervisor or administrator sets these hours from the supervisor board, not here, so nobody edits their own schedule.'}
        </p>
        {canEdit ? (
          <Link href="/staff/supervisor" className="btn-outline mt-3 inline-flex">
            {ar ? 'فتح لوحة الإشراف' : 'Open supervisor board'}
          </Link>
        ) : null}
        {ctx.actor.department ? (
          <p className="mt-3 text-[11px] text-white/50">
            {ar ? 'قسمك: ' : 'Your department: '}
            {departmentLabel(ctx.actor.department, lang)}
          </p>
        ) : null}
      </section>
    </div>
  );
}
