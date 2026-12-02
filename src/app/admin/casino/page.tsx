'use client';

import { useState } from 'react';
import { useAdminData, AdminHeading, Panel, State } from '@/components/admin/AdminUI';
import { fmt, api, ApiClientError } from '@/lib/client';

type Payload = {
  bets24h: number;
  wagered: number;
  paidOut: number;
  hold: number;
  rtp: number;
  openSports: number;
};

type Grants = { caps: { PER_USER_ADD: number; ALL_USERS_ADD: number; MAX_BALANCE: number }; grants: { id: string; amount: number; note: string | null; balanceAfter: number; createdAt: string; user: { username: string } }[] };

function ChipGrants() {
  const { data, reload } = useAdminData<Grants>('/api/admin/chips');
  const [target, setTarget] = useState<'USER' | 'ALL'>('USER');
  const [mode, setMode] = useState<'ADD' | 'SET'>('ADD');
  const [user, setUser] = useState('');
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const cap = data ? (target === 'ALL' ? data.caps.ALL_USERS_ADD : data.caps.PER_USER_ADD) : 0;

  async function submit() {
    setMsg('');
    const n = Number(amount);
    if (!Number.isInteger(n) || n < 0) return setMsg('اكتب رقم صحيح');
    const who = target === 'ALL' ? 'كل المستخدمين النشطين' : user || '؟';
    if (!window.confirm(`${mode === 'ADD' ? 'إضافة' : 'ضبط الرصيد على'} ${n} رقاقة لـ ${who}؟ (رقائق لعب فقط)`)) return;
    setBusy(true);
    try {
      const r = await api<{ users: number; granted: number; skipped: number; totalDelta: number }>('/api/admin/chips', {
        method: 'POST',
        json: { target, user: target === 'USER' ? user : undefined, mode: target === 'ALL' ? 'ADD' : mode, amount: n, reason, requestId: crypto.randomUUID() }
      });
      setMsg(`تم: ${r.granted} مستخدم، إجمالي ${r.totalDelta} رقاقة`);
      setAmount('');
      reload();
    } catch (e) {
      setMsg(e instanceof ApiClientError ? e.message : 'تعذّر التنفيذ');
    } finally {
      setBusy(false);
    }
  }

  const inp = 'w-full rounded-lg border border-white/15 bg-black/40 px-3 py-2 text-sm text-white';
  return (
    <Panel className="space-y-3">
      <div>
        <h3 className="font-display text-base font-black gold-text">رقائق تجريبية للكازينو</h3>
        <p className="text-[11px] text-white/50">رقائق لعب فقط. لا تتحول لنقاط أو أرباح ولا تمس المحفظة الحقيقية. كل منحة تُسجَّل في سجل التدقيق.</p>
      </div>
      <div className="flex gap-2 text-xs">
        {(['USER', 'ALL'] as const).map((t) => (
          <button key={t} type="button" onClick={() => setTarget(t)} className={`rounded-full border px-3 py-1 ${target === t ? 'border-gold-300 bg-gold-500/20 text-gold-100' : 'border-white/15 text-white/70'}`}>{t === 'USER' ? 'مستخدم' : 'كل المستخدمين'}</button>
        ))}
        {target === 'USER' && (['ADD', 'SET'] as const).map((m) => (
          <button key={m} type="button" onClick={() => setMode(m)} className={`rounded-full border px-3 py-1 ${mode === m ? 'border-gold-300 bg-gold-500/20 text-gold-100' : 'border-white/15 text-white/70'}`}>{m === 'ADD' ? 'إضافة' : 'ضبط الرصيد'}</button>
        ))}
      </div>
      {target === 'USER' && <input className={inp} placeholder="اسم المستخدم أو الإيميل" value={user} onChange={(e) => setUser(e.target.value)} />}
      <input className={inp} inputMode="numeric" placeholder={mode === 'SET' && target === 'USER' ? 'الرصيد الجديد' : `المبلغ (حتى ${fmt(cap)})`} value={amount} onChange={(e) => setAmount(e.target.value.replace(/\D/g, ''))} />
      <input className={inp} placeholder="السبب (مطلوب)" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={200} />
      <button type="button" disabled={busy || reason.trim().length < 3 || !amount} onClick={() => void submit()} className="w-full rounded-full py-2 text-sm font-black text-black disabled:opacity-50" style={{ background: 'linear-gradient(180deg,#fff1b0,#e0a93a)' }}>{busy ? '...' : 'تنفيذ'}</button>
      {msg && <p className="text-xs text-gold-200">{msg}</p>}
      {data && data.grants.length > 0 && (
        <div className="max-h-52 space-y-1 overflow-auto text-[11px] text-white/70">
          {data.grants.map((g) => (
            <div key={g.id} className="flex justify-between gap-2 border-t border-white/10 pt-1">
              <span className="truncate">@{g.user.username} · {g.note?.replace('منحة إدارية: ', '')}</span>
              <span className="shrink-0 text-gold-200">{g.amount > 0 ? '+' : ''}{g.amount}</span>
            </div>
          ))}
        </div>
      )}
    </Panel>
  );
}

export default function AdminCasino() {
  const { data, loading, error } = useAdminData<Payload>('/api/admin/casino');

  const tiles = data
    ? [
        { label: 'جولات ٢٤ ساعة', value: fmt(data.bets24h) },
        { label: 'مراهنات ٢٤ ساعة', value: fmt(data.wagered) },
        { label: 'مدفوعات ٢٤ ساعة', value: fmt(data.paidOut) },
        { label: 'هامش المنصة', value: fmt(data.hold) },
        { label: 'RTP الفعلي', value: `${data.rtp}%` },
        { label: 'توقعات رياضية مفتوحة', value: fmt(data.openSports) }
      ]
    : [];

  return (
    <div className="space-y-5">
      <AdminHeading title="الكازينو" subtitle="أداء الألعاب على مدار ٢٤ ساعة — بيانات حقيقية من قاعدة البيانات" />
      <State loading={loading} error={error} />
      {data ? (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {tiles.map((t) => (
              <div key={t.label} className="luxe-flat p-4">
                <div className="text-[11px] text-white/45">{t.label}</div>
                <div className="mt-1 font-display text-xl font-black gold-text">{t.value}</div>
              </div>
            ))}
          </div>
          <Panel className="text-xs leading-relaxed text-gray-300">
            كل جولة تُسوَّى على الخادم من بذرة عادلة (Provably Fair) وتُسجَّل في سجل النقاط. الهامش المعروض هو الفرق
            بين إجمالي المراهنات والمدفوعات خلال ٢٤ ساعة، وليس ربحًا مضمونًا — النتائج عشوائية داخل حدود RTP المعلنة.
          </Panel>
        </>
      ) : null}
      <ChipGrants />
    </div>
  );
}
