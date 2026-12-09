'use client';

import { useState } from 'react';
import { useAdminData, AdminHeading, Panel, State } from '@/components/admin/AdminUI';
import { api, ApiClientError } from '@/lib/client';

type Contest = {
  id: string;
  title: string;
  description: string | null;
  prize: string;
  topN: number;
  startsAt: string;
  endsAt: string;
};

const input = 'h-10 w-full rounded-xl border border-white/10 bg-ink-900/60 px-3 text-sm text-white/90';
const label = 'mb-1 block text-[11px] font-semibold text-white/60';

const local = (d: Date) => {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};

export default function AdminContest() {
  const { data, loading, error, reload } = useAdminData<{ contests: Contest[] }>('/api/admin/contest');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [prize, setPrize] = useState('');
  const [topN, setTopN] = useState('3');
  const [startsAt, setStartsAt] = useState(local(new Date()));
  const [endsAt, setEndsAt] = useState(local(new Date(Date.now() + 7 * 86400000)));
  const [msg, setMsg] = useState('');

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setMsg('');
    try {
      await api('/api/admin/contest', {
        method: 'POST',
        json: { title, description, prize, topN, startsAt: new Date(startsAt).toISOString(), endsAt: new Date(endsAt).toISOString() }
      });
      setTitle('');
      setDescription('');
      setPrize('');
      setMsg('تم إنشاء المسابقة ✅');
      reload();
    } catch (e2) {
      setMsg(e2 instanceof ApiClientError ? e2.message : 'فشل الحفظ');
    }
  }

  async function close(id: string) {
    await api('/api/admin/contest', { method: 'PATCH', json: { id, close: true } }).catch(() => null);
    reload();
  }

  const now = Date.now();
  const status = (c: Contest) =>
    new Date(c.startsAt).getTime() > now ? 'هتبدأ قريب' : new Date(c.endsAt).getTime() <= now ? 'خلصت' : 'شغالة';

  return (
    <div className="space-y-4">
      <AdminHeading
        title="المسابقات"
        subtitle="مسابقة بوقت محدد وجايزة لأعلى عدد نقاط خلال الفترة. المتصدرين بيتحسبوا من سجل النقاط، من غير أي نقاط إضافية."
      />
      <Panel>
        <form onSubmit={create} className="space-y-2">
          <input required className={input} placeholder="عنوان المسابقة" value={title} onChange={(e) => setTitle(e.target.value)} />
          <input className={input} placeholder="وصف مختصر (اختياري)" value={description} onChange={(e) => setDescription(e.target.value)} />
          <input required className={input} placeholder="الجايزة — مثال: 500 جنيه + شهر Elite" value={prize} onChange={(e) => setPrize(e.target.value)} />
          <div className="grid grid-cols-3 gap-2">
            <div>
              <span className={label}>عدد الفايزين</span>
              <input className={input} inputMode="numeric" value={topN} onChange={(e) => setTopN(e.target.value)} />
            </div>
            <div className="col-span-2">
              <span className={label}>البداية</span>
              <input type="datetime-local" className={input} value={startsAt} onChange={(e) => setStartsAt(e.target.value)} />
            </div>
          </div>
          <div>
            <span className={label}>النهاية</span>
            <input type="datetime-local" className={input} value={endsAt} onChange={(e) => setEndsAt(e.target.value)} />
          </div>
          <button type="submit" className="btn btn-luxe h-10 w-full text-sm">إنشاء المسابقة</button>
          {msg && <p className="text-xs text-white/70">{msg}</p>}
        </form>
      </Panel>

      <Panel>
        <State loading={loading} error={error} empty={!data?.contests.length} />
        {data && data.contests.length > 0 && (
          <div className="space-y-2">
            {(data?.contests ?? []).map((c) => (
              <div key={c.id} className="rounded-xl border border-white/10 bg-white/[0.02] p-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold text-white">{c.title}</p>
                    <p className="mt-0.5 text-xs text-white/60">{c.prize} — أعلى {c.topN}</p>
                    <p className="mt-1 text-[11px] text-white/40">
                      {new Date(c.startsAt).toLocaleString('ar-EG')} ← {new Date(c.endsAt).toLocaleString('ar-EG')}
                    </p>
                  </div>
                  <div className="text-left">
                    <p className="text-[11px] text-gold-300">{status(c)}</p>
                    {status(c) === 'شغالة' && (
                      <button className="btn btn-ghost mt-2 h-8 px-2 text-[11px]" onClick={() => close(c.id)}>
                        إنهاء الآن
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </Panel>
      <p className="text-xs text-white/40">
        صفحة الأعضاء: <a href="/contest" className="text-gold-300">/contest</a> — بتعرض المسابقة الشغالة أو اللي خلصت آخر واحدة.
      </p>
    </div>
  );
}
