'use client';

import { useState } from 'react';
import { useAdminData, AdminHeading, Panel, State, Badge } from '@/components/admin/AdminUI';
import { api, ApiClientError } from '@/lib/client';

type Poll = { id: string; question: string; options: unknown; active: boolean; endsAt: string | null; votes: number };

const input = 'h-10 w-full rounded-xl border border-white/10 bg-ink-900/60 px-3 text-sm text-white/90';

export default function AdminPolls() {
  const { data, loading, error, reload } = useAdminData<{ polls: Poll[] }>('/api/admin/polls');
  const [question, setQuestion] = useState('');
  const [options, setOptions] = useState(['', '']);
  const [endsAt, setEndsAt] = useState('');
  const [msg, setMsg] = useState('');

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setMsg('');
    const clean = options.map((o) => o.trim()).filter(Boolean);
    if (clean.length < 2) {
      setMsg('لازم اختيارين على الأقل');
      return;
    }
    try {
      await api('/api/admin/polls', { method: 'POST', json: { question, options: clean, endsAt: endsAt || undefined } });
      setQuestion('');
      setOptions(['', '']);
      setEndsAt('');
      setMsg('تم إضافة الاستطلاع ✅');
      reload();
    } catch (e2) {
      setMsg(e2 instanceof ApiClientError ? e2.message : 'فشل الحفظ');
    }
  }

  async function toggle(id: string, active: boolean) {
    await api('/api/admin/polls', { method: 'PATCH', json: { id, active } }).catch(() => null);
    reload();
  }

  return (
    <div className="space-y-4">
      <AdminHeading title="الاستطلاعات" subtitle="أسئلة بتظهر للأعضاء في /polls. كل عضو بيصوّت مرة واحدة." />
      <Panel>
        <form onSubmit={create} className="space-y-2">
          <input required className={input} placeholder="السؤال" value={question} onChange={(e) => setQuestion(e.target.value)} />
          {options.map((o, i) => (
            <input
              key={i}
              className={input}
              placeholder={`اختيار ${i + 1}`}
              value={o}
              onChange={(e) => setOptions((arr) => arr.map((v, idx) => (idx === i ? e.target.value : v)))}
            />
          ))}
          <div className="flex gap-2">
            {options.length < 6 && (
              <button type="button" className="btn btn-ghost h-9 px-3 text-xs" onClick={() => setOptions((a) => [...a, ''])}>
                + اختيار
              </button>
            )}
            <input type="date" className={input} value={endsAt} onChange={(e) => setEndsAt(e.target.value)} />
            <button type="submit" className="btn-luxe h-9 px-4 text-xs">إضافة</button>
          </div>
          {msg && <p className="text-xs text-gold-300">{msg}</p>}
        </form>
      </Panel>
      <State loading={loading} error={error} empty={(data?.polls ?? []).length === 0} />
      <div className="space-y-2">
        {(data?.polls ?? []).map((p) => (
          <Panel key={p.id}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-sm font-bold text-white">{p.question} <Badge tone={p.active ? 'green' : 'red'}>{p.active ? 'شغال' : 'مقفول'}</Badge></p>
                <p className="text-[11px] text-white/45">
                  {(Array.isArray(p.options) ? (p.options as string[]) : []).join(' · ')} — {p.votes} صوت
                </p>
              </div>
              <button className="btn btn-ghost h-8 px-3 text-xs" onClick={() => toggle(p.id, !p.active)}>{p.active ? 'إغلاق' : 'تشغيل'}</button>
            </div>
          </Panel>
        ))}
      </div>
    </div>
  );
}
