'use client';

import { useState } from 'react';
import { useAdminData, AdminHeading, Panel, State, Badge, Th, Td } from '@/components/admin/AdminUI';
import { api, fmt, ApiClientError } from '@/lib/client';

type Kind = 'DEMO' | 'REWARD' | 'PLAY' | 'CASH';

type Payload = {
  grouped: { kind: Kind; _sum: { balance: number | null }; _count: { _all: number } }[];
  top: {
    id: string;
    kind: Kind;
    balance: number;
    user: { username: string; profile: { displayName: string | null } | null };
  }[];
};

const KIND_META: Record<string, { label: string; icon: string; note: string; tone: 'gold' | 'green' | 'amber' | 'muted' }> = {
  DEMO: { label: 'الرصيد التجريبي', icon: '◈', note: 'لا قيمة نقدية — للتجربة فقط', tone: 'muted' },
  REWARD: { label: 'نقاط المكافآت', icon: '✦', note: 'نقاط ولاء قابلة للاستبدال', tone: 'gold' },
  PLAY: { label: 'رصيد اللعب', icon: '★', note: 'رصيد لعب مُكتسب', tone: 'green' },
  CASH: { label: 'الرصيد النقدي', icon: '¤', note: 'مجمّد حتى تفعيل التشغيل الحقيقي', tone: 'amber' }
};

export default function AdminWallets() {
  const { data, loading, error, reload } = useAdminData<Payload>('/api/admin/wallets');

  const [userId, setUserId] = useState('');
  const [kind, setKind] = useState<'DEMO' | 'REWARD'>('DEMO');
  const [amount, setAmount] = useState('1000');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      await api('/api/admin/wallets', {
        method: 'POST',
        json: { userId: userId.trim(), kind, amount: Number(amount), note: note.trim() || undefined }
      });
      setMsg({ ok: true, text: 'تم تسجيل التعديل في دفتر الأستاذ وسجل التدقيق.' });
      setNote('');
      reload();
    } catch (err) {
      setMsg({ ok: false, text: err instanceof ApiClientError ? err.message : 'تعذّر تنفيذ التعديل' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <AdminHeading
        title="المحافظ والأرصدة"
        subtitle="أربعة دفاتر مستقلة — لا تُدمج الأرصدة أبداً"
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {(data?.grouped ?? []).map((g) => {
          const meta = KIND_META[g.kind] ?? KIND_META.DEMO;
          return (
            <div key={g.kind} className="panel p-4">
              <div className="flex items-center justify-between">
                <span className="text-lg text-gold-300">{meta.icon}</span>
                <Badge tone={meta.tone}>{g.kind}</Badge>
              </div>
              <p className="mt-2 text-xs text-gray-400">{meta.label}</p>
              <p className="heading text-xl">{fmt(g._sum.balance ?? 0)}</p>
              <p className="mt-1 text-[11px] text-gray-500">{g._count._all} حساب</p>
              <p className="mt-1 text-[11px] text-gray-600">{meta.note}</p>
            </div>
          );
        })}
        {!data && <div className="panel p-4 sm:col-span-2 lg:col-span-4"><State loading={loading} error={error} /></div>}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div>
          <h3 className="mb-2 text-sm font-bold text-gold-300">تعديل رصيد إداري</h3>
          <Panel>
            <form onSubmit={submit} className="space-y-3">
              <label className="block text-xs text-gray-400">
                معرّف المستخدم
                <input
                  value={userId}
                  onChange={(e) => setUserId(e.target.value)}
                  required
                  placeholder="cuid..."
                  className="mt-1 w-full rounded-lg border border-white/10 bg-ink-800 px-3 py-2 text-sm text-white outline-none focus:border-gold-500/50"
                />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block text-xs text-gray-400">
                  الدفتر
                  <select
                    value={kind}
                    onChange={(e) => setKind(e.target.value as 'DEMO' | 'REWARD')}
                    className="mt-1 w-full rounded-lg border border-white/10 bg-ink-800 px-3 py-2 text-sm text-white outline-none focus:border-gold-500/50"
                  >
                    <option value="DEMO">الرصيد التجريبي</option>
                    <option value="REWARD">نقاط المكافآت</option>
                  </select>
                </label>
                <label className="block text-xs text-gray-400">
                  المقدار (±)
                  <input
                    type="number"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    required
                    className="mt-1 w-full rounded-lg border border-white/10 bg-ink-800 px-3 py-2 text-sm text-white outline-none focus:border-gold-500/50"
                  />
                </label>
              </div>
              <label className="block text-xs text-gray-400">
                ملاحظة
                <input
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  maxLength={200}
                  placeholder="سبب التعديل (يُحفظ في سجل التدقيق)"
                  className="mt-1 w-full rounded-lg border border-white/10 bg-ink-800 px-3 py-2 text-sm text-white outline-none focus:border-gold-500/50"
                />
              </label>
              <button
                type="submit"
                disabled={busy}
                className="w-full rounded-lg bg-gold-500 px-4 py-2 text-sm font-bold text-ink-950 disabled:opacity-50"
              >
                {busy ? 'جارٍ التنفيذ…' : 'تنفيذ التعديل'}
              </button>
              {msg && (
                <p className={`rounded-lg p-2 text-xs ${msg.ok ? 'bg-emerald-500/10 text-emerald-300' : 'bg-red-500/10 text-red-300'}`}>
                  {msg.text}
                </p>
              )}
              <p className="text-[11px] leading-relaxed text-gray-500">
                لا يمكن تعديل الرصيد النقدي أو رصيد اللعب من هنا. التعديلات تُسجَّل في{' '}
                <span className="text-gray-400">WalletEntry</span> مع سبب ومرجع ومعرّف فاعل.
              </p>
            </form>
          </Panel>
        </div>

        <div>
          <h3 className="mb-2 text-sm font-bold text-gold-300">أعلى 25 رصيداً</h3>
          <State loading={loading} error={error} empty={!data?.top.length} />
          {data && data.top.length > 0 ? (
            <Panel>
              <table className="w-full">
                <thead>
                  <tr>
                    <Th>المستخدم</Th>
                    <Th>الدفتر</Th>
                    <Th>الرصيد</Th>
                  </tr>
                </thead>
                <tbody>
                  {data.top.map((row) => (
                    <tr key={row.id} className="border-t border-white/5">
                      <Td>@{row.user.username}</Td>
                      <Td>
                        <Badge tone={KIND_META[row.kind]?.tone ?? 'muted'}>{row.kind}</Badge>
                      </Td>
                      <Td className="font-mono">{fmt(row.balance)}</Td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Panel>
          ) : null}
        </div>
      </div>
    </div>
  );
}
