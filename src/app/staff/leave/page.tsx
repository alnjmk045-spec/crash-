'use client';

import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/client';
import { EmptyState } from '@/components/v4/EmptyState';

type LeaveRow = {
  id: string;
  kind: string;
  startDate: string;
  endDate: string;
  reason: string;
  status: string;
  decisionNote: string | null;
  createdAt: string;
  user?: { username: string; profile: { displayName: string | null } | null };
};

const KIND_AR: Record<string, string> = { annual: 'سنوية', sick: 'مرضية', unpaid: 'بدون راتب', emergency: 'طارئة' };
const STATUS_AR: Record<string, string> = {
  pending: 'قيد المراجعة',
  approved: 'موافق عليها',
  rejected: 'مرفوضة',
  cancelled: 'ملغاة'
};

function todayKey() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
}

/**
 * /staff/leave — request leave and follow its state.
 *
 * One form, one list, and for reviewers a queue with approve/reject. The server
 * refuses self-decisions and overlapping open requests, so the page can stay
 * simple: whatever it shows came back from the API.
 */
export default function LeavePage() {
  const [mine, setMine] = useState<LeaveRow[] | null>(null);
  const [queue, setQueue] = useState<LeaveRow[] | null>(null);
  const [scope, setScope] = useState<'mine' | 'queue'>('mine');
  const [canReview, setCanReview] = useState(false);
  const [kind, setKind] = useState('annual');
  const [startDate, setStartDate] = useState(todayKey());
  const [endDate, setEndDate] = useState(todayKey());
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const r = await api<{ items: LeaveRow[]; canReview: boolean }>('/api/staff/leave?scope=mine');
      setMine(r.items);
      setCanReview(r.canReview);
      setError(null);
    } catch {
      setError('تعذّر تحميل طلبات الإجازة.');
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (scope !== 'queue') return;
    setQueue(null);
    api<{ items: LeaveRow[] }>('/api/staff/leave?scope=queue')
      .then((r) => setQueue(r.items))
      .catch(() => setQueue([]));
  }, [scope]);

  async function submit() {
    setBusy(true);
    setNotice(null);
    try {
      await api('/api/staff/leave', { method: 'POST', json: { kind, startDate, endDate, reason } });
      setNotice('تم إرسال الطلب.');
      setReason('');
      await load();
    } catch (e) {
      setNotice(e instanceof Error ? e.message : 'تعذّر إرسال الطلب.');
    } finally {
      setBusy(false);
    }
  }

  async function decide(id: string, decision: 'approved' | 'rejected') {
    try {
      await api('/api/staff/leave', { method: 'PATCH', json: { id, decision } });
      const r = await api<{ items: LeaveRow[] }>('/api/staff/leave?scope=queue');
      setQueue(r.items);
    } catch (e) {
      setNotice(e instanceof Error ? e.message : 'تعذّر تنفيذ القرار.');
    }
  }

  async function cancel(id: string) {
    try {
      await api('/api/staff/leave', { method: 'PATCH', json: { id, action: 'cancel' } });
      await load();
    } catch (e) {
      setNotice(e instanceof Error ? e.message : 'تعذّر إلغاء الطلب.');
    }
  }

  return (
    <div className="space-y-5">
      <section className="panel p-5">
        <p className="v4-eyebrow">طلب إجازة</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <label className="block">
            <span className="label">النوع</span>
            <select value={kind} onChange={(e) => setKind(e.target.value)} className="input mt-1 w-full text-sm">
              {Object.entries(KIND_AR).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="label">من</span>
            <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="input mt-1 w-full text-sm" />
          </label>
          <label className="block">
            <span className="label">إلى</span>
            <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="input mt-1 w-full text-sm" />
          </label>
        </div>
        <label className="mt-3 block">
          <span className="label">السبب</span>
          <textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            rows={3}
            maxLength={600}
            className="input mt-1 w-full resize-y text-sm"
            placeholder="اكتب سببًا قصيرًا"
          />
        </label>
        <div className="mt-3 flex items-center gap-3">
          <button onClick={submit} disabled={busy || reason.trim().length < 5} className="btn-gold disabled:opacity-40">
            {busy ? 'جارٍ الإرسال…' : 'إرسال الطلب'}
          </button>
          {notice ? <span className="text-xs text-gold-100">{notice}</span> : null}
        </div>
        {error ? <p className="mt-2 text-xs text-red-300">{error}</p> : null}
      </section>

      <section className="panel overflow-hidden">
        <div className="flex items-center justify-between gap-2 border-b border-white/[0.06] p-3">
          <div className="flex gap-1">
            <button onClick={() => setScope('mine')} className={scope === 'mine' ? 'tab tab-active' : 'tab'} aria-pressed={scope === 'mine'}>
              طلباتي
            </button>
            {canReview ? (
              <button onClick={() => setScope('queue')} className={scope === 'queue' ? 'tab tab-active' : 'tab'} aria-pressed={scope === 'queue'}>
                طابور المراجعة
              </button>
            ) : null}
          </div>
        </div>

        {scope === 'mine' ? (
          mine === null ? (
            <div className="p-4">
              <div className="skeleton h-20 w-full" />
            </div>
          ) : mine.length === 0 ? (
            <EmptyState compact title="لا طلبات بعد" description="أول طلب إجازة ترسله سيظهر هنا مع حالته." />
          ) : (
            <ul className="divide-y divide-white/[0.05]">
              {mine.map((r) => (
                <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 p-3">
                  <div className="min-w-0">
                    <p className="text-[13px] text-white/80">
                      {KIND_AR[r.kind] ?? r.kind} · <span dir="ltr">{r.startDate} → {r.endDate}</span>
                    </p>
                    <p className="mt-1 line-clamp-2 text-[11.5px] text-white/40">{r.reason}</p>
                    {r.decisionNote ? <p className="mt-1 text-[11px] text-gold-200/70">{r.decisionNote}</p> : null}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={r.status === 'approved' ? 'chip chip-gold' : 'chip'}>{STATUS_AR[r.status] ?? r.status}</span>
                    {r.status === 'pending' ? (
                      <button onClick={() => cancel(r.id)} className="staff-tap text-[11px] text-white/50 underline hover:text-white/80">
                        إلغاء
                      </button>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          )
        ) : queue === null ? (
          <div className="p-4">
            <div className="skeleton h-20 w-full" />
          </div>
        ) : queue.length === 0 ? (
          <EmptyState compact title="لا طلبات قيد المراجعة" description="كل الطلبات تم البتّ فيها." />
        ) : (
          <ul className="divide-y divide-white/[0.05]">
            {queue.map((r) => (
              <li key={r.id} className="p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[13px] text-white/80">{r.user?.profile?.displayName || r.user?.username || '—'}</p>
                  <p className="v4-num text-[11.5px] text-white/40" dir="ltr">
                    {r.startDate} → {r.endDate}
                  </p>
                </div>
                <p className="mt-1 text-[11.5px] text-white/45">{KIND_AR[r.kind] ?? r.kind} · {r.reason}</p>
                <div className="mt-2 flex gap-2">
                  <button onClick={() => decide(r.id, 'approved')} className="btn-gold staff-tap !px-3 !py-1.5 text-xs">
                    موافقة
                  </button>
                  <button onClick={() => decide(r.id, 'rejected')} className="btn-outline staff-tap !px-3 !py-1.5 text-xs">
                    رفض
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
