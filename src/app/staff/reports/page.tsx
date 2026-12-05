'use client';

import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/client';
import { EmptyState } from '@/components/v4/EmptyState';

type ReportRow = {
  id: string;
  dateKey: string;
  department: string;
  departmentLabel?: string;
  summary: string;
  issues: string | null;
  needs: string | null;
  createdAt: string;
  author?: { username: string; profile: { displayName: string | null } | null };
};

type MineResponse = { items: ReportRow[]; canReadAll: boolean; today: string };

/**
 * /staff/reports — the daily report.
 *
 * One report per person per Cairo day (the API upserts), so re-submitting edits
 * today's entry rather than creating a duplicate. Oversight roles get a second
 * tab with everyone's reports for a chosen day.
 */
export default function ReportsPage() {
  const [mine, setMine] = useState<MineResponse | null>(null);
  const [summary, setSummary] = useState('');
  const [issues, setIssues] = useState('');
  const [needs, setNeeds] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [scope, setScope] = useState<'mine' | 'all'>('mine');
  const [all, setAll] = useState<ReportRow[] | null>(null);
  const [date, setDate] = useState('');
  const [department, setDepartment] = useState('');

  const load = useCallback(async () => {
    try {
      const r = await api<MineResponse>('/api/staff/daily-report?scope=mine');
      setMine(r);
      setError(null);
      const todayRow = r.items.find((i) => i.dateKey === r.today);
      if (todayRow) {
        setSummary(todayRow.summary);
        setIssues(todayRow.issues ?? '');
        setNeeds(todayRow.needs ?? '');
      }
    } catch {
      setError('تعذّر تحميل التقارير.');
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (scope !== 'all') return;
    setAll(null);
    const qs = new URLSearchParams({ scope: 'all' });
    if (date) qs.set('date', date);
    if (department) qs.set('department', department);
    api<{ items: ReportRow[] }>(`/api/staff/daily-report?${qs.toString()}`)
      .then((r) => setAll(r.items))
      .catch(() => setAll([]));
  }, [scope, date, department]);

  async function submit() {
    setBusy(true);
    setNotice(null);
    try {
      await api('/api/staff/daily-report', {
        method: 'POST',
        json: { summary, issues: issues || null, needs: needs || null }
      });
      setNotice('تم حفظ تقرير اليوم.');
      await load();
    } catch (e) {
      setNotice(e instanceof Error ? e.message : 'تعذّر حفظ التقرير.');
    } finally {
      setBusy(false);
    }
  }

  const todayRow = mine?.items.find((i) => i.dateKey === mine?.today) ?? null;
  const tooShort = summary.trim().length < 10;

  return (
    <div className="space-y-5">
      <section className="panel p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="v4-eyebrow">تقرير اليوم</p>
            <h2 className="heading mt-2 text-lg">{todayRow ? 'التقرير محفوظ — يمكنك تعديله' : 'اكتب تقرير اليوم'}</h2>
          </div>
          <span className="chip">{mine?.today ?? '—'}</span>
        </div>

        <div className="mt-4 space-y-3">
          <label className="block">
            <span className="label">ملخص اليوم</span>
            <textarea
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              rows={4}
              maxLength={2000}
              className="input mt-1 w-full resize-y text-sm"
              placeholder="ما أنجزته اليوم، وما تحرّك في قسمك."
            />
            <span className={`mt-1 block text-[10.5px] ${tooShort ? 'text-white/30' : 'text-jade-400'}`}>
              {summary.trim().length}/2000 — 10 أحرف على الأقل
            </span>
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="label">مشكلات واجهتها</span>
              <textarea
                value={issues}
                onChange={(e) => setIssues(e.target.value)}
                rows={3}
                maxLength={1000}
                className="input mt-1 w-full resize-y text-sm"
                placeholder="اختياري"
              />
            </label>
            <label className="block">
              <span className="label">ما تحتاجه غدًا</span>
              <textarea
                value={needs}
                onChange={(e) => setNeeds(e.target.value)}
                rows={3}
                maxLength={1000}
                className="input mt-1 w-full resize-y text-sm"
                placeholder="اختياري"
              />
            </label>
          </div>
          <div className="flex items-center gap-3">
            <button onClick={submit} disabled={busy || tooShort} className="btn-gold disabled:opacity-40">
              {busy ? 'جارٍ الحفظ…' : todayRow ? 'تحديث التقرير' : 'إرسال التقرير'}
            </button>
            {notice ? <span className="text-xs text-gold-100">{notice}</span> : null}
          </div>
          {error ? <p className="text-xs text-red-300">{error}</p> : null}
        </div>
      </section>

      <section className="panel overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] p-3">
          <div className="flex gap-1">
            <button onClick={() => setScope('mine')} className={scope === 'mine' ? 'tab tab-active' : 'tab'} aria-pressed={scope === 'mine'}>
              تقاريري
            </button>
            {mine?.canReadAll ? (
              <button onClick={() => setScope('all')} className={scope === 'all' ? 'tab tab-active' : 'tab'} aria-pressed={scope === 'all'}>
                كل التقارير
              </button>
            ) : null}
          </div>
          {scope === 'all' ? (
            <div className="flex gap-2">
              <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="input h-9 w-auto py-1 text-xs" aria-label="التاريخ" />
              <input
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="input h-9 w-32 py-1 text-xs"
                placeholder="القسم (اختياري)"
                aria-label="القسم"
              />
            </div>
          ) : null}
        </div>

        {scope === 'mine' ? (
          !mine ? (
            <div className="p-4">
              <div className="skeleton h-24 w-full" />
            </div>
          ) : mine.items.length === 0 ? (
            <EmptyState compact title="لا تقارير بعد" description="أول تقرير تكتبه سيظهر هنا مع تاريخه." />
          ) : (
            <ul className="divide-y divide-white/[0.05]">
              {mine.items.map((r) => (
                <li key={r.id} className="p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="v4-num text-[11px] text-white/35" dir="ltr">
                      {r.dateKey}
                    </span>
                    <span className="chip">{r.departmentLabel || r.department}</span>
                  </div>
                  <p className="mt-2 whitespace-pre-wrap text-[13px] leading-relaxed text-white/70">{r.summary}</p>
                  {r.issues ? <p className="mt-2 text-[11.5px] text-amber-200/70">مشكلات: {r.issues}</p> : null}
                  {r.needs ? <p className="mt-1 text-[11.5px] text-sky-200/70">مطلوب: {r.needs}</p> : null}
                </li>
              ))}
            </ul>
          )
        ) : all === null ? (
          <div className="p-4">
            <div className="skeleton h-24 w-full" />
          </div>
        ) : all.length === 0 ? (
          <EmptyState compact title="لا تقارير في هذا اليوم" description="جرّب تاريخًا آخر أو امسح فلتر القسم." />
        ) : (
          <ul className="divide-y divide-white/[0.05]">
            {all.map((r) => (
              <li key={r.id} className="p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[12.5px] text-white/75">{r.author?.profile?.displayName || r.author?.username || '—'}</span>
                  <span className="v4-num text-[11px] text-white/35" dir="ltr">
                    {r.dateKey} · {r.departmentLabel || r.department}
                  </span>
                </div>
                <p className="mt-2 whitespace-pre-wrap text-[13px] leading-relaxed text-white/65">{r.summary}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
