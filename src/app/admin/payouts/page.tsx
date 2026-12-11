'use client';

import { useState } from 'react';
import { useAdminData, AdminHeading, Panel, State, Badge, Th, Td } from '@/components/admin/AdminUI';
import { api, money, ago, ApiClientError, currenciesOf } from '@/lib/client';
import { nonMemberPayoutReason } from '@/lib/payouts';

type Row = {
  id: string;
  amountCents: number;
  currency: string;
  status: string;
  method: string | null;
  reference: string | null;
  requestedAt: string;
  paidAt: string | null;
  user: { username: string };
};

export default function AdminPayouts() {
  const { data, loading, error, reload } = useAdminData<{ items: Row[]; heldBack?: number; heldBackNote?: string }>('/api/admin/payouts');
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [approverId, setApproverId] = useState('');

  async function move(id: string, status: string) {
    setBusy(id);
    setMsg(null);
    try {
      await api(`/api/admin/payouts/${id}`, {
        method: 'POST',
        json: { status, ...(status === 'PAID' ? { approverId: approverId || undefined } : {}) }
      });
      setMsg('تم تحديث طلب الصرف.');
      reload();
    } catch (e) {
      setMsg(e instanceof ApiClientError ? e.message : 'فشل التحديث');
    } finally {
      setBusy(null);
    }
  }

  return (
    <div>
      <AdminHeading title="طلبات الصرف" subtitle="مراجعة طلبات السحب النقدي" />
      <div className="mb-3 rounded-lg border border-emerald-500/25 bg-emerald-500/10 p-3 text-xs leading-relaxed text-emerald-200">
        راجع الطلب، حوّل المبلغ على بيانات المستلم، ثم اضغط «مدفوع». المالك يؤكّد الدفع مباشرة، وأي موظف آخر يحتاج موافقة زميل ثانٍ.
      </div>
      <div className="panel mb-3 flex flex-wrap items-center gap-2 p-3 text-xs">
        <span className="muted">معرّف الموظف الموافق الثاني (للدّفع):</span>
        <input className="input h-8 w-64 text-xs" value={approverId} onChange={(e) => setApproverId(e.target.value)} placeholder="cuid للموظف الآخر" />
      </div>
      {msg && <p className="mb-2 text-sm text-gold-300">{msg}</p>}
      {data && currenciesOf(data.items).length > 1 && (
        <div className="mb-3 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs leading-relaxed text-amber-200">
          الطلبات المعروضة بعملات مختلفة ({currenciesOf(data.items).join(' / ')}). كل مبلغ معروض بعملته المسجّلة، ولا يوجد إجمالي لأن الجمع بين عملات مختلفة لا يصح.
        </div>
      )}
      {data && (data.heldBack ?? 0) > 0 && (
        <div className="mb-3 rounded-lg border border-white/10 bg-white/[0.03] p-3 text-[11px] leading-relaxed text-white/50">
          {data.heldBack} {data.heldBackNote ?? 'سطر محفوظ ومستبعد من الطابور.'}
        </div>
      )}
      <State loading={loading} error={error} empty={!data?.items.length} />
      {data && data.items.length > 0 && (
        <Panel>
          <table className="w-full">
            <thead><tr className="border-b border-[color:var(--line)]">
              <Th>المستخدم</Th><Th>المبلغ</Th><Th>الطريقة</Th><Th>بيانات الاستلام</Th><Th>الحالة</Th><Th>الطلب</Th><Th>إجراء</Th>
            </tr></thead>
            <tbody>
              {data.items.map((r) => (
                <tr key={r.id} className="border-b border-[color:var(--line)]/50">
                  <Td>
                    @{r.user.username}
                    {nonMemberPayoutReason(r.id) && (
                      <Badge tone="amber">{nonMemberPayoutReason(r.id)}</Badge>
                    )}
                  </Td>
                  <Td className="font-semibold">{money(r.amountCents, r.currency)}</Td>
                  <Td className="text-xs">{r.method || '—'}</Td>
                  <Td className="text-xs">
                    {r.reference ? (
                      <button
                        onClick={() => navigator.clipboard?.writeText(r.reference as string)}
                        className="font-mono text-gold-300 hover:underline"
                        title="نسخ"
                      >
                        {r.reference}
                      </button>
                    ) : '—'}
                  </Td>
                  <Td><Badge tone={r.status === 'PAID' ? 'green' : r.status === 'REJECTED' ? 'red' : 'amber'}>{r.status}</Badge></Td>
                  <Td>{ago(r.requestedAt)}</Td>
                  <Td>
                    {r.status === 'PAID' || r.status === 'REJECTED' ? (
                      <span className="text-xs text-white/40">مغلق</span>
                    ) : (
                      <div className="flex flex-wrap gap-1">
                        <button disabled={busy === r.id} onClick={() => move(r.id, 'APPROVED')} className="btn btn-ghost h-7 px-2 text-xs">اعتماد</button>
                        <button disabled={busy === r.id} onClick={() => move(r.id, 'PROCESSING')} className="btn btn-ghost h-7 px-2 text-xs">قيد التنفيذ</button>
                        <button disabled={busy === r.id} onClick={() => move(r.id, 'PAID')} className="btn btn-gold h-7 px-2 text-xs">مدفوع</button>
                        <button disabled={busy === r.id} onClick={() => move(r.id, 'REJECTED')} className="btn btn-danger h-7 px-2 text-xs">رفض</button>
                      </div>
                    )}
                  </Td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>
      )}
    </div>
  );
}
