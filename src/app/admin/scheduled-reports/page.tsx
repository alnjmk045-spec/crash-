'use client';

import { useState } from 'react';
import { AdminHeading, Badge, Panel, State, Th, Td, useAdminData } from '@/components/admin/AdminUI';
import { api, ApiClientError } from '@/lib/client';

type Run = {
  id: string;
  ranAt: string;
  rowCount: number;
  total: number;
  error: string | null;
  summary: { datasetLabel?: string; rangeLabel?: string; valueLabel?: string } | null;
};

type Report = {
  id: string;
  name: string;
  dataset: string;
  dimension: string;
  rangeKey: string;
  cadence: string;
  hourLocal: number;
  enabled: boolean;
  lastRunAt: string | null;
  nextRunAt: string | null;
  runs: Run[];
};

type Dataset = { key: string; ar: string; dimensions: string[]; valueLabel: string };
type Payload = { reports: Report[]; datasets: Dataset[] };

const CADENCE_LABEL: Record<string, string> = {
  DAILY: 'كل يوم',
  WEEKLY: 'كل أسبوع',
  MONTHLY: 'كل 30 يومًا'
};

const DIMENSION_LABEL: Record<string, string> = {
  hour: 'الساعة',
  day: 'اليوم',
  status: 'الحالة',
  country: 'الدولة',
  reason: 'السبب',
  type: 'النوع'
};

const RANGE_LABEL: Record<string, string> = {
  '1h': 'آخر ساعة',
  '6h': 'آخر 6 ساعات',
  '24h': 'آخر 24 ساعة',
  '7d': 'آخر 7 أيام',
  '30d': 'آخر 30 يومًا'
};

function fmt(dt: string | null) {
  if (!dt) return '—';
  return new Date(dt).toLocaleString('ar-EG', { dateStyle: 'short', timeStyle: 'short' });
}

/**
 * SCHEDULED REPORTS — a saved report-builder query on a cadence.
 *
 * Evaluation is daily, not live: the cron entry is `0 9 * * *` (Vercel Hobby
 * rejects anything more frequent), and Vercel can fire it anywhere inside that
 * hour. The page says so instead of implying real-time delivery.
 */
export default function ScheduledReportsPage() {
  const { data, loading, error, reload } = useAdminData<Payload>('/api/admin/scheduled-reports');
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const [name, setName] = useState('تقرير المستخدمين اليومي');
  const [dataset, setDataset] = useState('users');
  const [dimension, setDimension] = useState('day');
  const [rangeKey, setRangeKey] = useState('24h');
  const [cadence, setCadence] = useState('DAILY');
  const [hourLocal, setHourLocal] = useState(9);

  const activeDataset = (data?.datasets ?? []).find((d) => d.key === dataset);

  async function act(key: string, fn: () => Promise<unknown>, okMsg: string) {
    setBusy(key);
    setMsg(null);
    try {
      await fn();
      setMsg(okMsg);
      reload();
    } catch (e) {
      setMsg(e instanceof ApiClientError ? e.message : 'فشلت العملية');
    } finally {
      setBusy(null);
    }
  }

  function create() {
    const dim = (activeDataset?.dimensions ?? ['day']).includes(dimension) ? dimension : (activeDataset?.dimensions?.[0] ?? 'day');
    return act(
      'create',
      () =>
        api('/api/admin/scheduled-reports', {
          method: 'POST',
          json: { name: name.trim(), dataset, dimension: dim, rangeKey, cadence, hourLocal }
        }),
      'تم إنشاء التقرير المجدول ✅'
    );
  }

  function toggle(report: Report) {
    return act(
      report.id,
      () => api('/api/admin/scheduled-reports', { method: 'PATCH', json: { id: report.id, enabled: !report.enabled } }),
      report.enabled ? 'تم إيقاف التقرير' : 'تم تفعيل التقرير'
    );
  }

  function runNow(report: Report) {
    return act(report.id, () => api(`/api/admin/scheduled-reports/${report.id}/run`, { method: 'POST' }), 'تم التشغيل وحُفظت النتيجة ✅');
  }

  function remove(report: Report) {
    return act(
      report.id,
      () => api(`/api/admin/scheduled-reports?id=${report.id}`, { method: 'DELETE' }),
      'تم حذف التقرير وسجل تشغيله'
    );
  }

  return (
    <div className="space-y-4">
      <AdminHeading
        title="التقارير المجدولة"
        subtitle="تقارير من مُنشئ التقارير تُحفظ وتُشغَّل تلقائيًا، مع سجل لكل تشغيل"
      />

      <Panel>
        <p className="text-sm">
          التشغيل اليومي فقط: المهمة المجدولة تعمل مرة واحدة يوميًا عند <span className="font-bold">09:00 UTC</span>،
          وقد تنفَّذ في أي دقيقة داخل تلك الساعة. لذلك التقرير يعني «ما حدث حتى هذا التشغيل»، وليس تقريرًا لحظيًا.
          لو احتجت الرقم الآن، استخدم <span className="font-bold">تشغيل الآن</span>.
        </p>
      </Panel>

      <Panel>
        <h3 className="heading mb-3 text-sm">تقرير جديد</h3>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <label className="block">
            <span className="label">الاسم</span>
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          <label className="block">
            <span className="label">مجموعة البيانات</span>
            <select
              className="input"
              value={dataset}
              onChange={(e) => {
                setDataset(e.target.value);
                const ds = (data?.datasets ?? []).find((d) => d.key === e.target.value);
                setDimension(ds?.dimensions?.[0] ?? 'day');
              }}
            >
              {(data?.datasets ?? []).map((d) => (
                <option key={d.key} value={d.key}>{d.ar}</option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="label">التجميع حسب</span>
            <select className="input" value={dimension} onChange={(e) => setDimension(e.target.value)}>
              {(activeDataset?.dimensions ?? ['day']).map((d) => (
                <option key={d} value={d}>{DIMENSION_LABEL[d] ?? d}</option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="label">النافذة</span>
            <select className="input" value={rangeKey} onChange={(e) => setRangeKey(e.target.value)}>
              {Object.entries(RANGE_LABEL).map(([k, l]) => (
                <option key={k} value={k}>{l}</option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="label">التكرار</span>
            <select className="input" value={cadence} onChange={(e) => setCadence(e.target.value)}>
              {Object.entries(CADENCE_LABEL).map(([k, l]) => (
                <option key={k} value={k}>{l}</option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="label">الساعة (القاهرة)</span>
            <input
              className="input"
              type="number"
              min={0}
              max={23}
              value={hourLocal}
              onChange={(e) => setHourLocal(Number(e.target.value))}
            />
          </label>
        </div>
        <button className="btn btn-primary mt-3 text-sm" disabled={busy === 'create'} onClick={create}>
          إنشاء التقرير
        </button>
      </Panel>

      {msg && <Panel><p className="text-sm">{msg}</p></Panel>}

      <Panel>
        <h3 className="heading mb-3 text-sm">التقارير</h3>
        <State loading={loading} error={error} empty={!loading && !error && (data?.reports.length ?? 0) === 0} />
        {data && data.reports.length === 0 && <p className="muted text-sm">لا توجد تقارير مجدولة بعد.</p>}
        {data && data.reports.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr>
                  <Th>الاسم</Th>
                  <Th>البيانات</Th>
                  <Th>التكرار</Th>
                  <Th>التالي</Th>
                  <Th>آخر تشغيل</Th>
                  <Th>الحالة</Th>
                  <Th>إجراءات</Th>
                </tr>
              </thead>
              <tbody>
                {data.reports.map((r) => {
                  const ds = data.datasets.find((d) => d.key === r.dataset);
                  const last = r.runs[0];
                  return (
                    <tr key={r.id} className="border-b border-ink-800/60">
                      <Td>{r.name}</Td>
                      <Td className="text-xs">
                        {ds?.ar ?? r.dataset}
                        <span className="muted"> — {RANGE_LABEL[r.rangeKey] ?? r.rangeKey}</span>
                      </Td>
                      <Td className="text-xs">
                        {CADENCE_LABEL[r.cadence] ?? r.cadence} — {r.hourLocal}:00
                      </Td>
                      <Td className="text-xs">{r.enabled ? fmt(r.nextRunAt) : '—'}</Td>
                      <Td className="text-xs">
                        {last ? (
                          last.error ? (
                            <span className="text-red-300">فشل: {last.error}</span>
                          ) : (
                            <span>
                              {fmt(last.ranAt)}
                              <span className="muted"> — {last.rowCount} سجل، {last.total} {ds?.valueLabel ?? ''}</span>
                            </span>
                          )
                        ) : (
                          <span className="muted">لم يُشغَّل بعد</span>
                        )}
                      </Td>
                      <Td>
                        <Badge tone={r.enabled ? 'green' : 'muted'}>{r.enabled ? 'مفعّل' : 'موقوف'}</Badge>
                      </Td>
                      <Td>
                        <div className="flex flex-wrap gap-1">
                          <button className="btn btn-ghost text-xs" disabled={busy === r.id} onClick={() => runNow(r)}>
                            تشغيل الآن
                          </button>
                          <button className="btn btn-ghost text-xs" disabled={busy === r.id} onClick={() => toggle(r)}>
                            {r.enabled ? 'إيقاف' : 'تفعيل'}
                          </button>
                          {last && !last.error && (
                            <a className="btn btn-ghost text-xs" href={`/api/admin/scheduled-reports/${r.id}/csv?run=${last.id}`}>
                              CSV
                            </a>
                          )}
                          <button className="btn btn-ghost text-xs text-red-300" disabled={busy === r.id} onClick={() => remove(r)}>
                            حذف
                          </button>
                        </div>
                      </Td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  );
}
