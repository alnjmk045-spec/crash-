'use client';

import { useState } from 'react';
import { useAdminData, AdminHeading, Panel, State, Badge, Th, Td } from '@/components/admin/AdminUI';
import { api, ago, ApiClientError } from '@/lib/client';

type Network = 'TELEGRAM' | 'TIKTOK' | 'INSTAGRAM' | 'FACEBOOK';
type Kind = 'MEMBERS' | 'VIEWS' | 'FOLLOWERS' | 'LIKES';

type Service = {
  id: string;
  network: Network;
  kind: Kind;
  name: string;
  description: string | null;
  pricePointsPer1000: number;
  minQuantity: number;
  maxQuantity: number;
  providerCostCents: number | null;
  providerServiceId: string | null;
  active: boolean;
  sortOrder: number;
};

type Order = {
  id: string;
  network: Network;
  kind: Kind;
  target: string;
  quantity: number;
  pricePoints: number;
  status: string;
  note: string | null;
  failureReason: string | null;
  createdAt: string;
  updatedAt: string;
  user: { username: string };
  service: { name: string } | null;
};

type Payload = { services: Service[]; queue: Order[]; recent: Order[]; providerConfigured: boolean };

const NETWORK_LABEL: Record<Network, string> = {
  TELEGRAM: 'تليجرام',
  TIKTOK: 'تيك توك',
  INSTAGRAM: 'إنستجرام',
  FACEBOOK: 'فيسبوك'
};

const KIND_LABEL: Record<Kind, string> = {
  MEMBERS: 'أعضاء',
  VIEWS: 'مشاهدات',
  FOLLOWERS: 'متابعين',
  LIKES: 'لايكات'
};

const STATUS_LABEL: Record<string, string> = {
  PAID: 'مدفوع',
  SENT_TO_PROVIDER: 'عند المزود',
  DELIVERED: 'اتنفذ',
  FAILED: 'فشل',
  REFUNDED: 'فشل ورجعت النقاط',
  CANCELED: 'اتلغى',
  AWAITING_PAYMENT: 'مستني الدفع'
};

export default function AdminExternalPromotions() {
  const { data, loading, error, reload } = useAdminData<Payload>('/api/admin/promotions-external');
  const [drafts, setDrafts] = useState<Record<string, Partial<Service>>>({});
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const services = data?.services ?? [];

  function edit(s: Service, patch: Partial<Service>) {
    setDrafts((d) => ({ ...d, [s.id]: { ...d[s.id], ...patch } }));
  }

  function value<K extends keyof Service>(s: Service, key: K): Service[K] {
    const d = drafts[s.id];
    return (d && key in d ? (d[key] as Service[K]) : s[key]);
  }

  async function saveService(s: Service) {
    setBusy(s.id);
    setMsg(null);
    try {
      await api('/api/admin/promotions-external', {
        method: 'POST',
        json: {
          service: {
            id: s.id,
            network: s.network,
            kind: s.kind,
            name: s.name,
            description: s.description,
            pricePointsPer1000: Number(value(s, 'pricePointsPer1000')),
            minQuantity: Number(value(s, 'minQuantity')),
            maxQuantity: Number(value(s, 'maxQuantity')),
            providerCostCents: value(s, 'providerCostCents') === null ? null : Number(value(s, 'providerCostCents')),
            providerServiceId: value(s, 'providerServiceId'),
            active: Boolean(value(s, 'active')),
            sortOrder: s.sortOrder
          }
        }
      });
      setMsg('تم الحفظ.');
      setDrafts((d) => {
        const next = { ...d };
        delete next[s.id];
        return next;
      });
      reload();
    } catch (e) {
      setMsg(e instanceof ApiClientError ? e.message : 'مقدرناش نحفظ');
    } finally {
      setBusy(null);
    }
  }

  async function decide(o: Order, action: 'DELIVER' | 'FAIL') {
    setBusy(o.id);
    setMsg(null);
    try {
      await api('/api/admin/promotions-external', {
        method: 'POST',
        json: { orderId: o.id, action, note: reasons[o.id]?.trim() || undefined }
      });
      setMsg(action === 'DELIVER' ? 'اتعلّم إنه اتنفذ.' : 'اتعلّم إنه فشل والنقاط رجعت.');
      reload();
    } catch (e) {
      setMsg(e instanceof ApiClientError ? e.message : 'مقدرناش ننفّذ');
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-5">
      <AdminHeading
        title="ترويج خارجي"
        subtitle="مشاهدات ومتابعين ولايكات تتطلبها من بره. العضو بيدفع بنقاطه، وأنت بتنفّذ وتعلّم التسليم أو الفشل."
      />

      {msg && <p className="rounded-xl border border-gold-500/25 bg-gold-500/10 px-3 py-2 text-xs text-gold-200">{msg}</p>}
      {error && <p className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">{error}</p>}

      <Panel>
        <h2 className="mb-1 text-sm font-bold text-white">حالة المزود</h2>
        <p className="text-[11px] leading-relaxed text-white/50">
          {data?.providerConfigured
            ? 'المزود متسجّل في الإعدادات. الطلبات لسه بتتنفذ بإيدك لحد ما يتم توصيل الـ API.'
            : 'مفيش مزود متسجّل، فكل طلب بينزل في القائمة تحت وبيتنفذ بإيدك. لما تعمل حساب البانل، سجّل رابط الـ API والمفتاح من إعدادات المنصة، ورقم الخدمة في كل صف هنا.'}
        </p>
      </Panel>

      <Panel>
        <h2 className="mb-3 text-sm font-bold text-white">الخدمات</h2>
        {loading ? (
          <State loading error={null} />
        ) : services.length === 0 ? (
          <p className="py-6 text-center text-xs text-white/45">مفيش خدمات. الخدمات بتتزرع مرة واحدة، ولو محتاج واحدة جديدة قوللي.</p>
        ) : (
          <table className="w-full">
            <thead>
              <tr className="border-b border-[color:var(--line)]">
                <Th>الخدمة</Th>
                <Th>سعر / 1000 (نقاط)</Th>
                <Th>من</Th>
                <Th>لـ</Th>
                <Th>تكلفة البانل (ج.م / 1000)</Th>
                <Th>رقم الخدمة عند المزود</Th>
                <Th>مفتوحة</Th>
                <Th>إجراء</Th>
              </tr>
            </thead>
            <tbody>
              {services.map((s) => (
                <tr key={s.id} className="border-b border-[color:var(--line)]/50">
                  <Td>
                    {s.name}
                    <span className="block text-[10px] text-white/35">
                      {NETWORK_LABEL[s.network]} · {KIND_LABEL[s.kind]}
                    </span>
                  </Td>
                  <Td>
                    <input
                      className="input h-7 w-24 text-[11px]"
                      inputMode="numeric"
                      value={String(value(s, 'pricePointsPer1000'))}
                      onChange={(e) => edit(s, { pricePointsPer1000: Number(e.target.value.replace(/[^0-9]/g, '')) })}
                    />
                  </Td>
                  <Td>
                    <input
                      className="input h-7 w-20 text-[11px]"
                      inputMode="numeric"
                      value={String(value(s, 'minQuantity'))}
                      onChange={(e) => edit(s, { minQuantity: Number(e.target.value.replace(/[^0-9]/g, '')) })}
                    />
                  </Td>
                  <Td>
                    <input
                      className="input h-7 w-24 text-[11px]"
                      inputMode="numeric"
                      value={String(value(s, 'maxQuantity'))}
                      onChange={(e) => edit(s, { maxQuantity: Number(e.target.value.replace(/[^0-9]/g, '')) })}
                    />
                  </Td>
                  <Td>
                    <input
                      className="input h-7 w-20 text-[11px]"
                      inputMode="numeric"
                      value={value(s, 'providerCostCents') === null ? '' : String(Number(value(s, 'providerCostCents')) / 100)}
                      onChange={(e) =>
                        edit(s, { providerCostCents: e.target.value === '' ? null : Math.round(Number(e.target.value) * 100) })
                      }
                    />
                  </Td>
                  <Td>
                    <input
                      className="input h-7 w-24 text-[11px]"
                      value={value(s, 'providerServiceId') ?? ''}
                      onChange={(e) => edit(s, { providerServiceId: e.target.value })}
                    />
                  </Td>
                  <Td>
                    <input
                      type="checkbox"
                      checked={Boolean(value(s, 'active'))}
                      onChange={(e) => edit(s, { active: e.target.checked })}
                    />
                  </Td>
                  <Td>
                    <button className="btn btn-ghost h-7 px-2 text-[11px]" disabled={busy === s.id} onClick={() => saveService(s)}>
                      حفظ
                    </button>
                  </Td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Panel>

      <Panel>
        <h2 className="mb-3 text-sm font-bold text-white">طلبات مستنية التنفيذ ({data?.queue.length ?? 0})</h2>
        {loading ? (
          <State loading error={null} />
        ) : (data?.queue.length ?? 0) === 0 ? (
          <p className="py-6 text-center text-xs text-white/45">مفيش طلبات مستنية.</p>
        ) : (
          <table className="w-full">
            <thead>
              <tr className="border-b border-[color:var(--line)]">
                <Th>العضو</Th>
                <Th>الخدمة</Th>
                <Th>الهدف</Th>
                <Th>الكمية</Th>
                <Th>المدفوع</Th>
                <Th>الوقت</Th>
                <Th>قرار</Th>
              </tr>
            </thead>
            <tbody>
              {(data?.queue ?? []).map((o) => (
                <tr key={o.id} className="border-b border-[color:var(--line)]/50">
                  <Td>@{o.user.username}</Td>
                  <Td className="text-xs">{o.service?.name ?? o.kind}</Td>
                  <Td className="max-w-[220px] truncate text-xs">{o.target}</Td>
                  <Td>{o.quantity.toLocaleString('en-US')}</Td>
                  <Td>{o.pricePoints.toLocaleString('en-US')} نقطة</Td>
                  <Td className="text-xs">{ago(o.createdAt)}</Td>
                  <Td>
                    <div className="flex flex-col gap-1">
                      <input
                        className="input h-7 text-[11px]"
                        placeholder="سبب الفشل (لو هترفض)"
                        value={reasons[o.id] ?? ''}
                        onChange={(e) => setReasons({ ...reasons, [o.id]: e.target.value })}
                      />
                      <div className="flex gap-1">
                        <button className="btn btn-gold h-7 px-2 text-[11px]" disabled={busy === o.id} onClick={() => decide(o, 'DELIVER')}>
                          تم التسليم
                        </button>
                        <button className="btn btn-ghost h-7 px-2 text-[11px]" disabled={busy === o.id} onClick={() => decide(o, 'FAIL')}>
                          فشل واسترجاع
                        </button>
                      </div>
                    </div>
                  </Td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Panel>

      <Panel>
        <h2 className="mb-3 text-sm font-bold text-white">آخر الطلبات المحسومة</h2>
        {(data?.recent.length ?? 0) === 0 ? (
          <p className="py-6 text-center text-xs text-white/45">مفيش طلبات محسومة بعد.</p>
        ) : (
          <table className="w-full">
            <thead>
              <tr className="border-b border-[color:var(--line)]">
                <Th>العضو</Th>
                <Th>الخدمة</Th>
                <Th>الكمية</Th>
                <Th>المدفوع</Th>
                <Th>الحالة</Th>
                <Th>ملاحظة</Th>
                <Th>اتحسم</Th>
              </tr>
            </thead>
            <tbody>
              {(data?.recent ?? []).map((o) => (
                <tr key={o.id} className="border-b border-[color:var(--line)]/50">
                  <Td>@{o.user.username}</Td>
                  <Td className="text-xs">{o.service?.name ?? o.kind}</Td>
                  <Td>{o.quantity.toLocaleString('en-US')}</Td>
                  <Td>{o.pricePoints.toLocaleString('en-US')} نقطة</Td>
                  <Td>
                    <Badge tone={o.status === 'DELIVERED' ? 'green' : o.status === 'REFUNDED' || o.status === 'FAILED' ? 'red' : 'muted'}>
                      {STATUS_LABEL[o.status] ?? o.status}
                    </Badge>
                  </Td>
                  <Td className="text-xs">{o.failureReason ?? o.note ?? '—'}</Td>
                  <Td className="text-xs">{ago(o.updatedAt)}</Td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Panel>
    </div>
  );
}
