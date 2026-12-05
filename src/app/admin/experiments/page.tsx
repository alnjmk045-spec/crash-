'use client';

import { useState } from 'react';
import { AdminHeading, Badge, Panel, State, Td, Th, useAdminData } from '@/components/admin/AdminUI';
import { api, ApiClientError, ago, fmt } from '@/lib/client';

type Experiment = {
  id: string;
  key: string;
  name: string;
  hypothesis: string;
  status: string;
  variants: string[];
  split: number[];
  metric: string;
  startsAt: string | null;
  endsAt: string | null;
};

type Readout = {
  key: string;
  name: string;
  metric: string;
  metricLabel: string;
  from: string;
  to: string;
  variants: { variant: string; exposed: number; metric: number | null; rate: number | null }[];
  tooLarge: boolean;
  caveat: string;
};

type Payload = {
  canManage: boolean;
  metrics: { key: string; label: string }[];
  experiments: Experiment[];
  exposureCounts: Record<string, number>;
  readout: Readout | null;
};

const TONE: Record<string, 'green' | 'amber' | 'muted'> = { RUNNING: 'green', DRAFT: 'muted', STOPPED: 'amber' };

/** FORTRESS EXPERIMENTS: assignment, exposure and a readout from real events. */
export default function AdminExperimentsPage() {
  const [selected, setSelected] = useState('');
  const { data, loading, error, reload } = useAdminData<Payload>(`/api/admin/experiments${selected ? `?key=${encodeURIComponent(selected)}` : ''}`);
  const [form, setForm] = useState({ key: '', name: '', hypothesis: '', variants: 'control,treatment', split: '50,50', metric: 'signups' });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function create() {
    setBusy(true);
    setMsg(null);
    try {
      await api('/api/admin/experiments', {
        method: 'POST',
        json: {
          action: 'create',
          key: form.key.trim(),
          name: form.name.trim(),
          hypothesis: form.hypothesis.trim(),
          variants: form.variants.split(',').map((v) => v.trim()).filter(Boolean),
          split: form.split.split(',').map((n) => Number(n.trim())),
          metric: form.metric
        }
      });
      setMsg('تم إنشاء التجربة. شغّلها عشان تبدأ تجميع التعرضات.');
      setForm({ key: '', name: '', hypothesis: '', variants: 'control,treatment', split: '50,50', metric: 'signups' });
      reload();
    } catch (e) {
      setMsg(e instanceof ApiClientError ? e.message : 'فشل الإنشاء');
    } finally {
      setBusy(false);
    }
  }

  async function setStatus(key: string, status: string) {
    setBusy(true);
    setMsg(null);
    try {
      await api('/api/admin/experiments', { method: 'POST', json: { action: 'status', key, status } });
      setMsg(status === 'RUNNING' ? 'التجربة شغالة.' : status === 'STOPPED' ? 'التجربة اتوقفت.' : 'التجربة رجعت مسودة.');
      reload();
    } catch (e) {
      setMsg(e instanceof ApiClientError ? e.message : 'فشل التغيير');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <AdminHeading
        title="EXPERIMENTS — اختبار المزايا"
        subtitle="توزيع ثابت لكل مستخدم، تعرّض متسجّل، وقراءة من أحداث حقيقية"
      />

      {msg && <p className="text-sm text-gold-300">{msg}</p>}

      <State loading={loading} error={error} empty={!loading && !error && !data?.experiments.length} />

      {data && (
        <>
          <Panel>
            <h3 className="mb-2 text-sm font-semibold text-white/80">التجارب</h3>
            <table className="w-full border-collapse">
              <thead><tr><Th>التجربة</Th><Th>الحالة</Th><Th>النسخ</Th><Th>المقياس</Th><Th>تعرّضات</Th><Th>القراءة</Th>{data.canManage && <Th>تحكم</Th>}</tr></thead>
              <tbody>
                {data.experiments.map((e) => (
                  <tr key={e.id} className="border-t border-white/[0.06]">
                    <Td>
                      <div className="max-w-[240px] whitespace-normal">
                        <p className="font-medium">{e.name}</p>
                        <p className="text-[10px] text-white/35" dir="ltr">{e.key}</p>
                      </div>
                    </Td>
                    <Td><Badge tone={TONE[e.status] ?? 'muted'}>{e.status}</Badge></Td>
                    <Td className="text-[11px] text-white/60" ><span dir="ltr">{e.variants.map((v, i) => `${v} ${e.split[i]}%`).join(' · ')}</span></Td>
                    <Td className="text-[11px] text-white/60">{data.metrics.find((m) => m.key === e.metric)?.label ?? e.metric}</Td>
                    <Td>{fmt(data.exposureCounts[e.key] ?? 0)}</Td>
                    <Td>
                      <button type="button" className="btn btn-ghost h-8 px-2.5 text-[11px]" onClick={() => setSelected(e.key)}>اعرض</button>
                    </Td>
                    {data.canManage && (
                      <Td>
                        <div className="flex gap-1">
                          {e.status !== 'RUNNING' && <button type="button" className="btn btn-ghost h-8 px-2 text-[10px]" disabled={busy} onClick={() => setStatus(e.key, 'RUNNING')}>تشغيل</button>}
                          {e.status === 'RUNNING' && <button type="button" className="btn btn-ghost h-8 px-2 text-[10px]" disabled={busy} onClick={() => setStatus(e.key, 'STOPPED')}>إيقاف</button>}
                        </div>
                      </Td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
            {data.experiments.length === 0 && <p className="py-4 text-center text-xs text-white/40">مفيش تجارب لسه.</p>}
          </Panel>

          {data.readout && (
            <Panel>
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-white/80">قراءة: {data.readout.name}</h3>
                <button type="button" className="text-[10px] text-white/40" onClick={() => setSelected('')}>إغلاق</button>
              </div>
              <p className="mb-2 text-[11px] text-white/45">
                المقياس: {data.readout.metricLabel} · من {ago(data.readout.from)} إلى {ago(data.readout.to)}
              </p>
              <table className="w-full border-collapse">
                <thead><tr><Th>النسخة</Th><Th>مستخدمون</Th><Th>الحدث</Th><Th>النسبة</Th></tr></thead>
                <tbody>
                  {data.readout.variants.map((v) => (
                    <tr key={v.variant} className="border-t border-white/[0.06]">
                      <Td><span dir="ltr">{v.variant}</span></Td>
                      <Td>{fmt(v.exposed)}</Td>
                      <Td>{v.metric === null ? <span className="text-amber-300">مش محسوب</span> : fmt(v.metric)}</Td>
                      <Td>{v.rate === null ? '—' : `${(v.rate * 100).toFixed(2)}%`}</Td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {data.readout.tooLarge && <p className="mt-2 text-[11px] text-amber-300">عدد المستخدمين في نسخة أكبر من حد القراءة، فالأرقام مش محسوبة. ضيّق النافذة أو أوقف التجربة.</p>}
              <p className="mt-2 text-[11px] leading-relaxed text-white/40">{data.readout.caveat}</p>
            </Panel>
          )}

          {data.canManage && (
            <Panel>
              <h3 className="mb-2 text-sm font-semibold text-white/80">تجربة جديدة</h3>
              <div className="grid gap-2 md:grid-cols-2">
                <input className="input text-sm" dir="ltr" placeholder="key (a-z0-9_.-)" value={form.key} onChange={(e) => setForm({ ...form, key: e.target.value })} />
                <input className="input text-sm" placeholder="الاسم" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
                <input className="input text-sm md:col-span-2" placeholder="الفرضية: لو غيّرنا X، هيحصل Y" value={form.hypothesis} onChange={(e) => setForm({ ...form, hypothesis: e.target.value })} />
                <input className="input text-sm" dir="ltr" placeholder="control,treatment" value={form.variants} onChange={(e) => setForm({ ...form, variants: e.target.value })} />
                <input className="input text-sm" dir="ltr" placeholder="50,50" value={form.split} onChange={(e) => setForm({ ...form, split: e.target.value })} />
                <select className="input text-sm" value={form.metric} onChange={(e) => setForm({ ...form, metric: e.target.value })}>
                  {data.metrics.map((m) => <option key={m.key} value={m.key}>{m.label}</option>)}
                </select>
                <button type="button" className="btn btn-gold text-sm" disabled={busy || form.key.length < 3 || form.name.length < 3} onClick={create}>إنشاء</button>
              </div>
              <p className="mt-2 text-[11px] leading-relaxed text-white/40">
                التوزيع بيحصل بـ hash ثابت من مفتاح التجربة واليوزر، فالمستخدم بيفضل في نفس النسخة. التعرّض بيتسجل أول مرة الكود بينادي getVariant.
              </p>
            </Panel>
          )}
        </>
      )}
    </div>
  );
}
