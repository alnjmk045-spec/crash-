'use client';

import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/client';

type NetworkRow = {
  network: string;
  appId: string;
  iframeUrl: string;
  creditsPerUnit: number;
  secretSet: boolean;
};

type Conversion = {
  id: string;
  network: string;
  transactionId: string;
  username: string;
  units: number;
  credits: number;
  status: 'CREDITED' | 'REVERSED';
  createdAt: string;
  reversedAt: string | null;
};

type Redemption = {
  id: string;
  kind: 'VIP_MONTH' | 'STORE_DISCOUNT';
  credits: number;
  status: 'PENDING' | 'APPLIED' | 'CANCELED';
  orderId: string | null;
  username: string;
  createdAt: string;
  appliedAt: string | null;
};

type Payload = {
  config: { enabled: boolean; networks: NetworkRow[] };
  totals: { count: number; credits: number; reversedCount: number; reversedCredits: number };
  conversions: Conversion[];
  redemptions: Redemption[];
};

const KIND_LABEL: Record<string, string> = { VIP_MONTH: 'شهر VIP', STORE_DISCOUNT: 'خصم متجر' };

const NETWORK_LABEL: Record<string, string> = { wannads: 'Wannads', adgate: 'AdGate' };

/**
 * Offerwall administration: which wall is live, the network ids and secret, and
 * every conversion the networks have reported. Secrets are write-only — the
 * panel only ever learns whether one is stored.
 */
export default function AdminOfferwallPage() {
  const [data, setData] = useState<Payload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [enabled, setEnabled] = useState(false);
  const [rows, setRows] = useState<Record<string, { appId: string; iframeUrl: string; creditsPerUnit: string; secret: string }>>({});

  const load = useCallback(async () => {
    try {
      const res = await api<Payload>('/api/admin/offerwall');
      setData(res);
      setEnabled(res.config.enabled);
      const next: Record<string, { appId: string; iframeUrl: string; creditsPerUnit: string; secret: string }> = {};
      for (const n of res.config.networks) {
        next[n.network] = {
          appId: n.appId,
          iframeUrl: n.iframeUrl,
          creditsPerUnit: String(n.creditsPerUnit),
          secret: ''
        };
      }
      setRows(next);
    } catch {
      setError('مش متاح — محتاج صلاحية التقارير.');
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function settle(id: string, action: 'APPLIED' | 'CANCELED') {
    setMsg(null);
    setError(null);
    try {
      await api('/api/admin/offerwall/redemptions', { method: 'POST', json: { id, action } });
      setMsg(action === 'APPLIED' ? 'اتسجل إن VIP اتفعّل' : 'اتلغى ورجع الرصيد للعضو');
      await load();
    } catch {
      setError('مش قادر أعدّل الطلب — راجع الصلاحيات.');
    }
  }

  async function save() {
    setSaving(true);
    setMsg(null);
    setError(null);
    try {
      await api('/api/admin/offerwall', {
        method: 'POST',
        json: {
          enabled,
          networks: Object.fromEntries(
            Object.entries(rows).map(([network, v]) => [
              network,
              {
                appId: v.appId,
                iframeUrl: v.iframeUrl,
                creditsPerUnit: Number(v.creditsPerUnit) || 100,
                ...(v.secret ? { secret: v.secret } : {})
              }
            ])
          )
        }
      });
      setMsg('اتحفظ');
      await load();
    } catch {
      setError('مش اتحفظ — راجع الصلاحيات أو القيم.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="panel p-5">
        <h1 className="text-lg font-bold">شبكات العروض</h1>
        <p className="muted mt-1 text-xs leading-relaxed">
          رصيد العروض بيتحسب من الـ postback بتاع الشبكة بس، وبيتسجل في محفظة منفصلة غير قابلة للسحب ولا للتحويل.
        </p>
      </div>

      {error && <div className="panel p-4 text-sm text-red-300">{error}</div>}
      {msg && <div className="panel p-4 text-sm text-jade-300">{msg}</div>}

      <div className="panel p-5">
        <label className="flex items-center gap-3 text-sm font-semibold">
          <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} />
          تفعيل صفحة العروض للأعضاء
        </label>
      </div>

      {(data?.config.networks ?? []).map((n) => (
        <div key={n.network} className="panel space-y-3 p-5">
          <h2 className="font-bold">{NETWORK_LABEL[n.network] ?? n.network}</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-xs">
              <span className="muted">App / API id</span>
              <input
                className="input mt-1 h-10 w-full"
                value={rows[n.network]?.appId ?? ''}
                onChange={(e) => setRows((r) => ({ ...r, [n.network]: { ...r[n.network], appId: e.target.value } }))}
              />
            </label>
            <label className="text-xs">
              <span className="muted">نقاط لكل وحدة (افتراضي 100)</span>
              <input
                className="input mt-1 h-10 w-full"
                inputMode="numeric"
                value={rows[n.network]?.creditsPerUnit ?? ''}
                onChange={(e) => setRows((r) => ({ ...r, [n.network]: { ...r[n.network], creditsPerUnit: e.target.value } }))}
              />
            </label>
            <label className="text-xs sm:col-span-2">
              <span className="muted">رابط الـ iframe (استخدم {'{userId}'} لمكان معرّف العضو)</span>
              <input
                className="input mt-1 h-10 w-full"
                dir="ltr"
                value={rows[n.network]?.iframeUrl ?? ''}
                onChange={(e) => setRows((r) => ({ ...r, [n.network]: { ...r[n.network], iframeUrl: e.target.value } }))}
              />
            </label>
            <label className="text-xs sm:col-span-2">
              <span className="muted">
                Secret للتحقق من الـ postback {n.secretSet ? '(محفوظ — اكتب قيمة جديدة لتغييره)' : '(مش محفوظ)'}
              </span>
              <input
                className="input mt-1 h-10 w-full"
                dir="ltr"
                type="password"
                autoComplete="off"
                value={rows[n.network]?.secret ?? ''}
                onChange={(e) => setRows((r) => ({ ...r, [n.network]: { ...r[n.network], secret: e.target.value } }))}
              />
            </label>
          </div>
        </div>
      ))}

      <button onClick={save} disabled={saving} className="btn-luxe h-10 px-5 text-sm">
        {saving ? 'جارٍ الحفظ…' : 'حفظ'}
      </button>

      {data && (
        <div className="panel p-5">
          <h2 className="mb-3 font-bold">ملخص التحويلات</h2>
          <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
            <div><p className="muted text-xs">عدد التحويلات</p><p className="font-bold">{data.totals.count}</p></div>
            <div><p className="muted text-xs">إجمالي الرصيد الممنوح</p><p className="font-bold">{data.totals.credits.toLocaleString('en-US')}</p></div>
            <div><p className="muted text-xs">تحويلات مرتجعة</p><p className="font-bold">{data.totals.reversedCount}</p></div>
            <div><p className="muted text-xs">رصيد مرتجع</p><p className="font-bold">{data.totals.reversedCredits.toLocaleString('en-US')}</p></div>
          </div>
        </div>
      )}

      <div className="panel overflow-x-auto p-0">
        <table className="w-full text-xs">
          <thead className="bg-white/[0.03] text-white/50">
            <tr>
              <th className="p-2 text-start">الوقت</th>
              <th className="p-2 text-start">النوع</th>
              <th className="p-2 text-start">العضو</th>
              <th className="p-2 text-start">الرصيد</th>
              <th className="p-2 text-start">الحالة</th>
              <th className="p-2 text-start">إجراء</th>
            </tr>
          </thead>
          <tbody>
            {(data?.redemptions ?? []).map((r) => (
              <tr key={r.id} className="border-t border-white/[0.06]">
                <td className="p-2 whitespace-nowrap">{new Date(r.createdAt).toLocaleString('en-GB')}</td>
                <td className="p-2">{KIND_LABEL[r.kind] ?? r.kind}</td>
                <td className="p-2">@{r.username}</td>
                <td className="p-2 font-semibold">{r.credits.toLocaleString('en-US')}</td>
                <td className={`p-2 ${r.status === 'CANCELED' ? 'text-red-300' : r.status === 'PENDING' ? 'text-gold-300' : 'text-jade-300'}`}>
                  {r.status}
                </td>
                <td className="p-2">
                  {r.status === 'PENDING' ? (
                    <span className="flex gap-2">
                      <button onClick={() => settle(r.id, 'APPLIED')} className="btn-gold h-7 px-2 text-[10px]">اتفعّل</button>
                      <button onClick={() => settle(r.id, 'CANCELED')} className="btn-ghost h-7 px-2 text-[10px]">إلغاء</button>
                    </span>
                  ) : (
                    <span className="text-white/30">—</span>
                  )}
                </td>
              </tr>
            ))}
            {data && data.redemptions.length === 0 && (
              <tr><td colSpan={6} className="p-4 text-center text-white/40">مفيش استبدالات لسه</td></tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="panel overflow-x-auto p-0">
        <table className="w-full text-xs">
          <thead className="bg-white/[0.03] text-white/50">
            <tr>
              <th className="p-2 text-start">الوقت</th>
              <th className="p-2 text-start">الشبكة</th>
              <th className="p-2 text-start">العضو</th>
              <th className="p-2 text-start">Transaction</th>
              <th className="p-2 text-start">الرصيد</th>
              <th className="p-2 text-start">الحالة</th>
            </tr>
          </thead>
          <tbody>
            {(data?.conversions ?? []).map((c) => (
              <tr key={c.id} className="border-t border-white/[0.06]">
                <td className="p-2 whitespace-nowrap">{new Date(c.createdAt).toLocaleString('en-GB')}</td>
                <td className="p-2">{NETWORK_LABEL[c.network] ?? c.network}</td>
                <td className="p-2">@{c.username}</td>
                <td className="p-2 max-w-[160px] truncate" dir="ltr">{c.transactionId}</td>
                <td className="p-2 font-semibold">{c.credits.toLocaleString('en-US')}</td>
                <td className={`p-2 ${c.status === 'REVERSED' ? 'text-red-300' : 'text-jade-300'}`}>{c.status}</td>
              </tr>
            ))}
            {data && data.conversions.length === 0 && (
              <tr><td colSpan={6} className="p-4 text-center text-white/40">مفيش تحويلات لسه</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
