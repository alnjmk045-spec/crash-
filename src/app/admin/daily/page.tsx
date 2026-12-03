'use client';

import { useCallback, useEffect, useState } from 'react';
import { AdminHeading, Panel, State, Badge } from '@/components/admin/AdminUI';
import { api, ApiClientError } from '@/lib/client';
import { cn } from '@/lib/utils';

type ReportItem = {
  id: string;
  dateKey: string;
  department: string;
  departmentLabel?: string;
  summary: string;
  issues: string | null;
  needs: string | null;
  createdAt: string;
  author?: { username: string; profile: { displayName: string | null; avatarUrl: string | null } | null };
};
type AttendanceItem = {
  id: string;
  dateKey: string;
  checkInAt: string;
  checkOutAt: string | null;
};
type RosterItem = AttendanceItem & {
  department: string | null;
  departmentLabel: string | null;
  title: string | null;
  user: { username: string; profile: { displayName: string | null; avatarUrl: string | null } | null };
};

function timeOf(iso: string): string {
  return new Date(iso).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Cairo' });
}

export default function AdminDaily() {
  const [mine, setMine] = useState<{ items: ReportItem[]; canReadAll: boolean; today: string } | null>(null);
  const [att, setAtt] = useState<{ items: AttendanceItem[]; today: AttendanceItem | null; canReadAll: boolean } | null>(null);
  const [summary, setSummary] = useState('');
  const [issues, setIssues] = useState('');
  const [needs, setNeeds] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [allReports, setAllReports] = useState<ReportItem[] | null>(null);
  const [roster, setRoster] = useState<RosterItem[] | null>(null);
  const [schedule, setSchedule] = useState<{ shift: { days: number[]; startMin: number; endMin: number; active: boolean } | null; withinShift: boolean; online: boolean; summary: string } | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [r, a] = await Promise.all([
        api<{ items: ReportItem[]; canReadAll: boolean; today: string }>('/api/staff/daily-report'),
        api<{ items: AttendanceItem[]; today: AttendanceItem | null; canReadAll: boolean }>('/api/staff/attendance')
      ]);
      setMine(r);
      setAtt(a);
      api<{ shift: { days: number[]; startMin: number; endMin: number; active: boolean } | null; withinShift: boolean; online: boolean; summary: string }>('/api/staff/schedule')
        .then(setSchedule)
        .catch(() => setSchedule(null));
      const todayReport = r.items.find((x) => x.dateKey === r.today);
      if (todayReport) {
        setSummary(todayReport.summary);
        setIssues(todayReport.issues ?? '');
        setNeeds(todayReport.needs ?? '');
      }
      if (r.canReadAll || a.canReadAll) {
        api<{ items: ReportItem[] }>('/api/staff/daily-report?scope=all').then((x) => setAllReports(x.items)).catch(() => setAllReports([]));
        api<{ items: RosterItem[] }>('/api/staff/attendance?scope=roster').then((x) => setRoster(x.items)).catch(() => setRoster([]));
      }
    } catch (e) {
      setErr(e instanceof ApiClientError ? e.message : 'تعذّر تحميل البيانات');
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function punch() {
    setBusy(true);
    setMsg(null);
    try {
      const r = await api<{ action: string }>('/api/staff/attendance', { method: 'POST' });
      setMsg(r.action === 'checked_in' ? 'تم تسجيل الحضور.' : r.action === 'checked_out' ? 'تم تسجيل الانصراف.' : 'حضور اليوم مسجل ومكتمل.');
      void load();
    } catch (e) {
      setMsg(e instanceof ApiClientError ? e.message : 'فشل تسجيل الحضور');
    } finally {
      setBusy(false);
    }
  }

  async function saveReport() {
    setBusy(true);
    setMsg(null);
    try {
      await api('/api/staff/daily-report', { method: 'POST', json: { summary, issues: issues || undefined, needs: needs || undefined } });
      setMsg('تم حفظ تقرير اليوم.');
      void load();
    } catch (e) {
      setMsg(e instanceof ApiClientError ? e.message : 'فشل حفظ التقرير');
    } finally {
      setBusy(false);
    }
  }

  const punchLabel = !att?.today ? 'تسجيل حضور' : !att.today.checkOutAt ? 'تسجيل انصراف' : 'اكتمل حضور اليوم';
  const canReadAll = Boolean(mine?.canReadAll || att?.canReadAll);

  return (
    <div>
      <AdminHeading title="التقارير اليومية والحضور" subtitle="سجّل حضورك واكتب تقرير يومك — يصل لكل القيادات حسب سلسلة الإشراف" />
      {msg && <p className="mb-3 rounded-xl border border-gold-500/30 bg-gold-500/10 px-3 py-2 text-sm text-gold-300">{msg}</p>}
      <State loading={!mine && !err} error={err} />

      {mine && att && (
        <div className="grid gap-4 lg:grid-cols-2">
          {schedule?.shift && (
            <Panel className="lg:col-span-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-gold-300">مواعيد عملي</h2>
                  <p className="muted mt-1 text-xs">{schedule.summary} (بتوقيت القاهرة)</p>
                </div>
                <Badge tone={schedule.withinShift ? 'green' : 'amber'}>
                  {schedule.withinShift ? 'أنت الآن داخل مواعيد عملك' : 'أنت الآن خارج مواعيد عملك'}
                </Badge>
              </div>
              {!schedule.withinShift && (
                <p className="muted mt-2 text-xs">خارج المواعيد لا تصلك إشعارات الدعم ولا يمكنك استخدام لوحة الإدارة.</p>
              )}
            </Panel>
          )}
          <Panel>
            <h2 className="mb-3 text-base font-bold text-gold-300">حضوري</h2>
            <div className="mb-3 flex items-center gap-3">
              <Badge tone={!att.today ? 'muted' : att.today.checkOutAt ? 'green' : 'amber'}>
                {!att.today ? 'لم تسجل حضور اليوم' : att.today.checkOutAt ? `حضرت ${timeOf(att.today.checkInAt)} وانصرفت ${timeOf(att.today.checkOutAt)}` : `حاضر منذ ${timeOf(att.today.checkInAt)}`}
              </Badge>
              <button type="button" onClick={punch} disabled={busy || Boolean(att.today?.checkOutAt)} className="btn btn-gold disabled:opacity-40">
                {punchLabel}
              </button>
            </div>
            {att.items.length > 0 && (
              <div className="max-h-44 space-y-1 overflow-y-auto text-xs text-zinc-400">
                {att.items.map((x) => (
                  <div key={x.id} className="flex justify-between rounded-lg bg-white/[0.03] px-3 py-1.5">
                    <span dir="ltr">{x.dateKey}</span>
                    <span>{timeOf(x.checkInAt)} — {x.checkOutAt ? timeOf(x.checkOutAt) : '…'}</span>
                  </div>
                ))}
              </div>
            )}
          </Panel>

          <Panel>
            <h2 className="mb-3 text-base font-bold text-gold-300">تقريري اليومي ({mine.today})</h2>
            <textarea value={summary} onChange={(e) => setSummary(e.target.value)} rows={3} placeholder="ماذا أنجزت اليوم؟" className="input mb-2 w-full" />
            <textarea value={issues} onChange={(e) => setIssues(e.target.value)} rows={2} placeholder="مشاكل أو بلاغات تحتاج متابعة (اختياري)" className="input mb-2 w-full" />
            <textarea value={needs} onChange={(e) => setNeeds(e.target.value)} rows={2} placeholder="ما تحتاجه من الإدارة (اختياري)" className="input mb-3 w-full" />
            <button type="button" onClick={saveReport} disabled={busy || summary.trim().length < 10} className="btn btn-gold disabled:opacity-40">
              حفظ تقرير اليوم
            </button>
          </Panel>
        </div>
      )}

      {canReadAll && (
        <div className="mt-6 grid gap-4">
          <Panel>
            <h2 className="mb-3 text-base font-bold text-gold-300">كشف حضور اليوم</h2>
            {!roster ? (
              <p className="text-sm text-zinc-500">…</p>
            ) : roster.length === 0 ? (
              <p className="text-sm text-zinc-500">لم يسجل أحد الحضور بعد اليوم.</p>
            ) : (
              <div className="space-y-1.5">
                {roster.map((x) => (
                  <div key={x.id} className="flex flex-wrap items-center gap-2 rounded-xl bg-white/[0.03] px-3 py-2 text-sm">
                    <span className="font-bold text-zinc-100">{x.user.profile?.displayName ?? x.user.username}</span>
                    {x.departmentLabel && <Badge tone="muted">{x.departmentLabel}</Badge>}
                    <span className="ms-auto text-xs text-zinc-400">
                      {timeOf(x.checkInAt)} — {x.checkOutAt ? timeOf(x.checkOutAt) : 'حاضر الآن'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </Panel>

          <Panel>
            <h2 className="mb-3 text-base font-bold text-gold-300">تقارير الموظفين</h2>
            {!allReports ? (
              <p className="text-sm text-zinc-500">…</p>
            ) : allReports.length === 0 ? (
              <p className="text-sm text-zinc-500">لا توجد تقارير بعد.</p>
            ) : (
              <div className="space-y-2">
                {allReports.map((r) => (
                  <details key={r.id} className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2">
                    <summary className="flex cursor-pointer flex-wrap items-center gap-2 text-sm">
                      <span className="font-bold text-zinc-100">{r.author?.profile?.displayName ?? r.author?.username}</span>
                      <Badge tone="muted">{r.departmentLabel ?? r.department}</Badge>
                      <span className="ms-auto text-xs text-zinc-500" dir="ltr">{r.dateKey}</span>
                    </summary>
                    <div className="mt-2 space-y-1 border-t border-white/10 pt-2 text-sm text-zinc-300">
                      <p>{r.summary}</p>
                      {r.issues && <p className="text-amber-300/90">مشاكل: {r.issues}</p>}
                      {r.needs && <p className="text-gold-300/90">يحتاج: {r.needs}</p>}
                    </div>
                  </details>
                ))}
              </div>
            )}
          </Panel>
        </div>
      )}
    </div>
  );
}
