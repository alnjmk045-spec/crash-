'use client';

import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/client';
import { EmptyState } from '@/components/v4/EmptyState';

type AttendanceRow = {
  id: string;
  dateKey: string;
  checkInAt: string;
  checkOutAt: string | null;
};

type MineResponse = { items: AttendanceRow[]; today: AttendanceRow | null; canReadAll: boolean };
type RosterRow = AttendanceRow & {
  user: { username: string; profile: { displayName: string | null } | null };
  department: string | null;
  departmentLabel: string | null;
  title: string | null;
};

/**
 * /staff/attendance — today's check-in action plus my record for the last 14
 * days, and (for oversight roles) the day's roster.
 *
 * The button never decides in/out itself: it calls the existing POST and reads
 * back the action the server took, so the label on screen and the row in the
 * database cannot disagree.
 */
export default function AttendancePage() {
  const [mine, setMine] = useState<MineResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [scope, setScope] = useState<'mine' | 'roster'>('mine');
  const [roster, setRoster] = useState<RosterRow[] | null>(null);
  const [date, setDate] = useState<string>('');

  const load = useCallback(async () => {
    try {
      const r = await api<MineResponse>('/api/staff/attendance?scope=mine');
      setMine(r);
      setError(null);
    } catch {
      setError('تعذّر تحميل سجل الحضور. حدّث الصفحة وحاول مرة أخرى.');
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (scope !== 'roster') return;
    setRoster(null);
    api<{ items: RosterRow[] }>(`/api/staff/attendance?scope=roster${date ? `&date=${date}` : ''}`)
      .then((r) => setRoster(r.items))
      .catch(() => setRoster([]));
  }, [scope, date]);

  async function punch() {
    setBusy(true);
    setNotice(null);
    try {
      const r = await api<{ action: 'checked_in' | 'checked_out' | 'already_done' }>('/api/staff/attendance', {
        method: 'POST',
        json: {}
      });
      setNotice(
        r.action === 'checked_in'
          ? 'تم تسجيل الحضور.'
          : r.action === 'checked_out'
            ? 'تم تسجيل الانصراف.'
            : 'سجّلت حضورك وانصرافك اليوم بالفعل.'
      );
      await load();
    } catch {
      setNotice('تعذّر تسجيل الحضور. حاول مرة أخرى.');
    } finally {
      setBusy(false);
    }
  }

  const todayRow = mine?.today ?? null;
  const canPunch = !todayRow || !todayRow.checkOutAt;

  return (
    <div className="space-y-5">
      <section className="panel p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="v4-eyebrow">اليوم</p>
            <h2 className="heading mt-2 text-lg">
              {todayRow ? (todayRow.checkOutAt ? 'سجّلت الحضور والانصراف' : 'حاضر الآن') : 'لم تسجّل حضورك بعد'}
            </h2>
            {todayRow ? (
              <p className="muted mt-1 text-xs" dir="ltr">
                {new Date(todayRow.checkInAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
                {todayRow.checkOutAt
                  ? ` → ${new Date(todayRow.checkOutAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`
                  : ''}
              </p>
            ) : (
              <p className="muted mt-1 text-xs">التسجيل يفتح سجل اليوم باسمك، وتسجيل الانصراف يقفله.</p>
            )}
          </div>
          <button onClick={punch} disabled={busy || !canPunch} className="btn-gold disabled:opacity-40">
            {busy ? 'جارٍ التسجيل…' : todayRow ? (todayRow.checkOutAt ? 'تم اليوم' : 'تسجيل الانصراف') : 'تسجيل الحضور'}
          </button>
        </div>
        {notice ? (
          <p className="mt-3 rounded-xl border border-gold-500/30 bg-gold-500/[0.08] px-3 py-2 text-xs text-gold-100">{notice}</p>
        ) : null}
        {error ? <p className="mt-3 text-xs text-red-300">{error}</p> : null}
      </section>

      <section className="panel overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] p-3">
          <div className="flex gap-1">
            <button onClick={() => setScope('mine')} className={scope === 'mine' ? 'tab tab-active' : 'tab'} aria-pressed={scope === 'mine'}>
              سجلي
            </button>
            {mine?.canReadAll ? (
              <button
                onClick={() => setScope('roster')}
                className={scope === 'roster' ? 'tab tab-active' : 'tab'}
                aria-pressed={scope === 'roster'}
              >
                كشف اليوم
              </button>
            ) : null}
          </div>
          {scope === 'roster' ? (
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="input h-9 w-auto py-1 text-xs"
              aria-label="تاريخ الكشف"
            />
          ) : null}
        </div>

        {scope === 'mine' ? (
          !mine ? (
            <div className="p-4">
              <div className="skeleton h-24 w-full" />
            </div>
          ) : mine.items.length === 0 ? (
            <EmptyState compact title="لا يوجد سجل بعد" description="سيظهر هنا سجل الحضور من أول يوم تسجّل فيه." />
          ) : (
            <div className="staff-scroll">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-[10px] uppercase tracking-[0.2em] text-white/50">
                  <th scope="col" className="p-3 text-start font-bold">التاريخ</th>
                  <th scope="col" className="p-3 text-start font-bold">الحضور</th>
                  <th scope="col" className="p-3 text-start font-bold">الانصراف</th>
                </tr>
              </thead>
              <tbody>
                {mine.items.map((r) => (
                  <tr key={r.id} className="border-t border-white/[0.05]">
                    <td className="p-3 text-white/70" dir="ltr">
                      {r.dateKey}
                    </td>
                    <td className="v4-num p-3 text-white/70" dir="ltr">
                      {new Date(r.checkInAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
                    </td>
                    <td className="v4-num p-3 text-white/70" dir="ltr">
                      {r.checkOutAt ? new Date(r.checkOutAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
          )
        ) : roster === null ? (
          <div className="p-4">
            <div className="skeleton h-24 w-full" />
          </div>
        ) : roster.length === 0 ? (
          <EmptyState compact title="لا أحد سجّل حضوره في هذا اليوم" />
        ) : (
          <ul className="divide-y divide-white/[0.05]">
            {roster.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-3 p-3">
                <div className="min-w-0">
                  <p className="truncate text-[13px] text-white/80">{r.user.profile?.displayName || r.user.username}</p>
                  <p className="truncate text-[11px] text-white/55">
                    {r.departmentLabel || '—'}
                    {r.title ? ` · ${r.title}` : ''}
                  </p>
                </div>
                <span className="v4-num shrink-0 text-[12px] text-white/45" dir="ltr">
                  {new Date(r.checkInAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
                  {r.checkOutAt ? ` → ${new Date(r.checkOutAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}` : ''}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
