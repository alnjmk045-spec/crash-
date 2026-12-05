import Link from 'next/link';
import { cookies } from 'next/headers';
import { prisma } from '@/lib/db';
import { requireStaffContext } from '@/lib/staff/guard';
import { STAFF_DEPARTMENTS, canViewDepartmentBoard } from '@/lib/staff/registry';
import type { Lang } from '@/lib/i18n';

export const dynamic = 'force-dynamic';

/**
 * /staff/departments — every board that exists, with its real headcount.
 *
 * A board the visitor may not open still appears, greyed and without a link, so
 * the shape of the organisation is visible without exposing another
 * department's roster. The board page itself re-checks the same rule on the
 * server, so typing the URL does not get around it.
 */
export default async function DepartmentsPage() {
  const ctx = await requireStaffContext();
  const lang: Lang = cookies().get('fortress_lang')?.value === 'en' ? 'en' : 'ar';
  const ar = lang === 'ar';

  const counts = await prisma.staffMember
    .groupBy({ by: ['department'], where: { active: true }, _count: { _all: true } })
    .catch(() => [] as { department: string; _count: { _all: number } }[]);
  const countOf = (key: string) => counts.find((c) => c.department === key)?._count._all ?? 0;

  return (
    <div className="space-y-4">
      <div>
        <p className="v4-eyebrow">{ar ? 'أقسام العمل' : 'Department boards'}</p>
        <p className="muted mt-2 text-xs leading-relaxed">
          {ar
            ? 'كل قسم له لوحة خاصة بأعضائه. الأقسام الرقابية ترى كل اللوحات.'
            : 'Each department has a board for its members. Oversight departments see every board.'}
        </p>
      </div>

      <div className="v4-stagger grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {STAFF_DEPARTMENTS.map((d) => {
          const allowed = canViewDepartmentBoard(ctx.actor, d.key);
          const mine = ctx.actor.department === d.key;
          const head = (
            <>
              <div className="flex items-center justify-between gap-2">
                <span
                  aria-hidden="true"
                  className="grid h-9 w-9 place-items-center rounded-xl border border-gold-500/35 bg-gold-500/10 text-[10.5px] font-extrabold tracking-[0.14em] text-gold-200"
                >
                  {d.mark}
                </span>
                {mine ? <span className="chip chip-gold">{ar ? 'قسمي' : 'Mine'}</span> : null}
                {d.oversight ? <span className="chip">{ar ? 'رقابي' : 'Oversight'}</span> : null}
              </div>
              <p className="heading mt-3 text-base">{ar ? d.ar : d.en}</p>
              <p className="mt-1 text-[11.5px] text-white/40">
                {countOf(d.key)} {ar ? 'موظف نشط' : 'active staff'}
              </p>
            </>
          );
          return allowed ? (
            <Link key={d.key} href={`/staff/departments/${d.key}`} className="panel block p-4 transition hover:border-gold-500/40">
              {head}
            </Link>
          ) : (
            <div key={d.key} className="panel block p-4 opacity-55" aria-disabled="true">
              {head}
              <p className="mt-2 text-[10.5px] text-white/50">{ar ? 'لوحة قسم آخر' : 'Another department’s board'}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
