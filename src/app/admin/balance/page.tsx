'use client';

import { useState } from 'react';
import { useAdminData, AdminHeading, Panel, State, Badge, Th, Td } from '@/components/admin/AdminUI';
import { api, ago, ApiClientError } from '@/lib/client';

type PointsRow = {
  id: string;
  amount: number;
  note: string | null;
  balanceAfter: number;
  createdAt: string;
  user: { username: string; profile: { displayName: string } | null };
};

type CashRow = {
  id: string;
  amountCents: number;
  currency: string;
  note: string | null;
  status: string;
  createdAt: string;
  user: { username: string; profile: { displayName: string } | null };
};

type Recent = { recentPoints: PointsRow[]; recentCash: CashRow[] };

export default function AdminBalancePage() {
  const { data, loading, error, reload } = useAdminData<Recent>('/api/admin/balance');

  const [target, setTarget] = useState('');
  const [kind, setKind] = useState<'points' | 'cash'>('points');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    setErr(null);
    try {
      const r = await api<{ kind: string; username: string; points?: number; egp?: number; pendingApproval?: boolean }>('/api/admin/balance', {
        method: 'POST',
        json: { target: target.trim(), kind, amount: Number(amount), note }
      });
      setMsg(
        r.pendingApproval
          ? 'تم إرسال الطلب للإدارة العليا للموافقة. لن يتغير الرصيد قبل الاعتماد. تابعه من «طلبات الرصيد».'
          : r.kind === 'points'
          ? `تمت إضافة ${r.points?.toLocaleString('en-US')} نقطة لـ @${r.username} ✅`
          : `تمت إضافة ${r.egp?.toLocaleString('en-US')} جنيه لأرباح @${r.username} ✅`
      );
      setAmount('');
      setNote('');
      reload();
    } catch (e2) {
      setErr(e2 instanceof ApiClientError ? e2.message : 'تعذّر تنفيذ العملية');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <AdminHeading
        title="إضافة رصيد"
        subtitle="أضف نقاط أو رصيد مالي لأي مستخدم — يظهر فورًا في محفظته ويوصله إشعار"
      />

      <div className="grid gap-4 lg:grid-cols-[380px_1fr]">
        <Panel className="p-4">
          <form onSubmit={submit} className="space-y-3">
            <div>
              <label className="label">المستخدم (آيدي أو يوزر أو بريد)</label>
              <input
                className="input"
                value={target}
                onChange={(e) => setTarget(e.target.value)}
                placeholder="@username أو البريد"
                required
              />
            </div>

            <div>
              <label className="label">نوع الرصيد</label>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setKind('points')}
                  className={`btn flex-1 text-sm ${kind === 'points' ? 'btn-gold' : 'btn-ghost'}`}
                >
                  نقاط
                </button>
                <button
                  type="button"
                  onClick={() => setKind('cash')}
                  className={`btn flex-1 text-sm ${kind === 'cash' ? 'btn-gold' : 'btn-ghost'}`}
                >
                  جنيه (رصيد مالي)
                </button>
              </div>
            </div>

            <div>
              <label className="label">{kind === 'points' ? 'عدد النقاط' : 'المبلغ بالجنيه'}</label>
              <input
                className="input"
                type="number"
                min={1}
                step={kind === 'points' ? 1 : 0.5}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder={kind === 'points' ? 'مثال: 5000' : 'مثال: 50'}
                required
              />
              <p className="muted mt-1 text-[11px]">
                {kind === 'points' ? '100 نقطة = 1 جنيه عند التحويل من المحفظة.' : 'يُضاف كرصيد قابل للسحب مباشرة.'}
              </p>
            </div>

            <div>
              <label className="label">ملاحظة (اختياري)</label>
              <input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="سبب الإضافة" maxLength={300} />
            </div>

            <button className="btn btn-gold w-full" disabled={busy}>
              {busy ? 'جارٍ الإضافة...' : 'إضافة الرصيد'}
            </button>

            {msg && <p className="rounded-lg bg-emerald-500/10 p-2 text-xs text-emerald-300">{msg}</p>}
            {err && <p className="rounded-lg bg-red-500/10 p-2 text-xs text-red-300">{err}</p>}
          </form>
        </Panel>

        <div className="space-y-4">
          <State loading={loading} error={error} empty={!data || (data.recentPoints.length === 0 && data.recentCash.length === 0)} />

          {data && data.recentPoints.length > 0 && (
            <Panel>
              <h3 className="mb-2 px-3 pt-3 text-sm font-semibold">آخر إضافات النقاط</h3>
              <table className="w-full">
                <thead>
                  <tr className="border-b border-[color:var(--line)]">
                    <Th>المستخدم</Th>
                    <Th>النقاط</Th>
                    <Th>الرصيد بعدها</Th>
                    <Th>الملاحظة</Th>
                    <Th>الوقت</Th>
                  </tr>
                </thead>
                <tbody>
                  {data.recentPoints.map((r) => (
                    <tr key={r.id} className="border-b border-[color:var(--line)]/50">
                      <Td>
                        <div className="font-medium">{r.user.profile?.displayName || r.user.username}</div>
                        <div className="muted text-xs">@{r.user.username}</div>
                      </Td>
                      <Td>
                        <Badge tone={r.amount >= 0 ? 'green' : 'red'}>{r.amount >= 0 ? '+' : ''}{r.amount}</Badge>
                      </Td>
                      <Td>{r.balanceAfter}</Td>
                      <Td className="max-w-[220px] truncate text-xs">{r.note || '—'}</Td>
                      <Td className="text-xs">{ago(r.createdAt)}</Td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Panel>
          )}

          {data && data.recentCash.length > 0 && (
            <Panel>
              <h3 className="mb-2 px-3 pt-3 text-sm font-semibold">آخر إضافات الرصيد المالي</h3>
              <table className="w-full">
                <thead>
                  <tr className="border-b border-[color:var(--line)]">
                    <Th>المستخدم</Th>
                    <Th>المبلغ</Th>
                    <Th>الحالة</Th>
                    <Th>الملاحظة</Th>
                    <Th>الوقت</Th>
                  </tr>
                </thead>
                <tbody>
                  {data.recentCash.map((r) => (
                    <tr key={r.id} className="border-b border-[color:var(--line)]/50">
                      <Td>
                        <div className="font-medium">{r.user.profile?.displayName || r.user.username}</div>
                        <div className="muted text-xs">@{r.user.username}</div>
                      </Td>
                      <Td className="text-emerald-300">{(r.amountCents / 100).toLocaleString('en-US')} {r.currency}</Td>
                      <Td><Badge tone="gold">{r.status}</Badge></Td>
                      <Td className="max-w-[220px] truncate text-xs">{r.note || '—'}</Td>
                      <Td className="text-xs">{ago(r.createdAt)}</Td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Panel>
          )}
        </div>
      </div>
    </div>
  );
}
