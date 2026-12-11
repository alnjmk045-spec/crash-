'use client';

import { useState } from 'react';
import { POINTS_PER_EGP } from '@/lib/points';
import { useAdminData, AdminHeading, Panel, State, Badge, Th, Td } from '@/components/admin/AdminUI';
import { api, ago, ApiClientError } from '@/lib/client';

type Config = {
  open: boolean;
  enabled: boolean;
  closedReason: 'DISABLED' | 'NO_ROUTE' | 'NO_RATE' | null;
  egpPer1000Points: number;
  minPoints: number;
  maxPoints: number;
  routes: { method: string; label: string; handle: string }[];
};

type Row = {
  id: string;
  points: number;
  amountCents: number;
  currency: string;
  method: string;
  reference: string | null;
  note: string | null;
  status: 'PENDING' | 'PAID' | 'REJECTED' | 'CANCELED' | 'EXPIRED';
  reviewNote: string | null;
  createdAt: string;
  decidedAt: string | null;
  user: { username: string; pointsBalance?: number };
};

const STATUS_LABEL: Record<Row['status'], string> = {
  PENDING: 'مستني التأكيد',
  PAID: 'تم الشحن',
  REJECTED: 'مرفوض',
  CANCELED: 'اتلغى',
  EXPIRED: 'فات وقته'
};

function egp(cents: number) {
  return (cents / 100).toLocaleString('ar-EG', { maximumFractionDigits: 2 });
}

export default function AdminTopUps() {
  const { data, loading, error, reload } = useAdminData<{ config: Config; pending: Row[]; recent: Row[] }>(
    '/api/admin/topups'
  );
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [rate, setRate] = useState<string>('');
  const [minPoints, setMinPoints] = useState<string>('');
  const [maxPoints, setMaxPoints] = useState<string>('');
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const config = data?.config;
  // The switch the owner controls: nothing publishes a payment number until he
  // turns it on, whatever numbers happen to sit in settings.
  const switchOn = enabled ?? config?.enabled ?? false;

  async function saveConfig() {
    const nextRate = Number(rate === '' ? config?.egpPer1000Points ?? 0 : rate);
    const redeemEgp = 1000 / POINTS_PER_EGP;
    // The server refuses a price at or below the redeem value unless it is sent
    // on purpose. Ask here first, so the owner sees what he is about to do.
    const belowRedeem = nextRate > 0 && nextRate <= redeemEgp;
    if (belowRedeem) {
      const ok = window.confirm(
        `سعر ${nextRate} ج.م لكل 1000 نقطة مش أعلى من سعر الاسترجاع (${redeemEgp.toFixed(2)} ج.م). العضو هيقدر يشتري النقط ويسترجعها بمكسب. متأكد إن ده السعر اللي عايزه؟`
      );
      if (!ok) return;
    }
    setBusy('config');
    setMsg(null);
    try {
      await api('/api/admin/topups', {
        method: 'POST',
        json: {
          config: {
            enabled: switchOn,
            egpPer1000Points: nextRate,
            minPoints: Number(minPoints === '' ? config?.minPoints ?? 1000 : minPoints),
            maxPoints: Number(maxPoints === '' ? config?.maxPoints ?? 100000 : maxPoints)
          },
          forceBelowRedeem: belowRedeem
        }
      });
      setMsg('تم حفظ الإعدادات.');
      setRate('');
      setMinPoints('');
      setMaxPoints('');
      reload();
    } catch (e) {
      setMsg(e instanceof ApiClientError ? e.message : 'مقدرناش نحفظ');
    } finally {
      setBusy(null);
    }
  }

  async function decide(id: string, approve: boolean) {
    setBusy(id);
    setMsg(null);
    try {
      // The id travels in the path, not the body: the admin route reads it from
      // the URL, so posting it in the body would answer MISSING_ID.
      await api(`/api/admin/topups/${id}`, {
        method: 'POST',
        json: { approve, reviewNote: reasons[id]?.trim() || undefined }
      });
      setMsg(approve ? 'تم التأكيد والنقاط اتضافت.' : 'تم الرفض.');
      reload();
    } catch (e) {
      setMsg(e instanceof ApiClientError ? e.message : 'مقدرناش ننفّذ');
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-5">
      <AdminHeading title="شحن الرصيد" subtitle="العضو بيطلب نقاط، بيحوّل الفلوس بنفسه، وأنت بتأكد إن المبلغ وصل قبل ما النقاط تتحول." />

      {msg && <p className="rounded-xl border border-gold-500/25 bg-gold-500/10 px-3 py-2 text-xs text-gold-200">{msg}</p>}
      {error && <p className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">{error}</p>}

      <Panel>
        <h2 className="mb-1 text-sm font-bold text-white">سعر الشحن</h2>
        <p className="mb-3 text-[11px] text-white/45">
          ده السعر اللي العضو بيدفعه لكل 1000 نقطة. مش نفس سعر استرجاع النقاط (100 نقطة = 1 جنيه) — ده سعر البيع، وده سعر الشراء.
        </p>
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="text-xs text-white/60">
            جنيه لكل 1000 نقطة
            <input
              type="number"
              className="input mt-1"
              placeholder={config ? String(config.egpPer1000Points) : ''}
              value={rate}
              onChange={(e) => setRate(e.target.value)}
            />
            {(() => {
              // The price is a sale price, the redeem rate is the buy-back.
              // Show the spread at the moment it is set, because a price at or
              // below the redeem value turns the top-up into a payout machine.
              const typed = rate === '' ? config?.egpPer1000Points ?? 0 : Number(rate);
              const redeem = 1000 / POINTS_PER_EGP;
              const margin = typed - redeem;
              const bad = margin <= 0;
              return (
                <p className={`mt-1 text-[11px] leading-relaxed ${bad ? 'font-bold text-red-300' : 'text-white/50'}`}>
                  استرجاع 1000 نقطة = {redeem.toFixed(2)} ج.م · الفرق لكل 1000 نقطة:{' '}
                  {margin >= 0 ? '+' : ''}
                  {margin.toFixed(2)} ج.م
                  {bad && '، السعر ده بيخلي العضو يشتري ويسترجع بمكسب. لازم يبقى فوق سعر الاسترجاع.'}
                </p>
              );
            })()}
          </label>
          <label className="text-xs text-white/60">
            أقل طلب (نقاط)
            <input
              type="number"
              className="input mt-1"
              placeholder={config ? String(config.minPoints) : ''}
              value={minPoints}
              onChange={(e) => setMinPoints(e.target.value)}
            />
          </label>
          <label className="text-xs text-white/60">
            أكبر طلب (نقاط)
            <input
              type="number"
              className="input mt-1"
              placeholder={config ? String(config.maxPoints) : ''}
              value={maxPoints}
              onChange={(e) => setMaxPoints(e.target.value)}
            />
          </label>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <button className="btn btn-gold h-9 px-4 text-xs" disabled={busy === 'config'} onClick={saveConfig}>
            {busy === 'config' ? 'جارٍ الحفظ…' : 'حفظ'}
          </button>
          {config && (
            <span className="text-[11px] text-white/45">
              الحالي: {config.egpPer1000Points.toLocaleString('ar-EG-u-nu-latn')} ج.م / 1000 نقطة · من {config.minPoints.toLocaleString('en-US')} لـ{' '}
              {config.maxPoints.toLocaleString('en-US')} نقطة
            </span>
          )}
        </div>

        <div className="mt-4 border-t border-white/[0.06] pt-3">
          <div className="mb-3 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setEnabled(!switchOn)}
              className={`chip text-[11px] ${switchOn ? 'border-emerald-500/50 text-emerald-300' : 'border-white/15 text-white/50'}`}
            >
              {switchOn ? 'الشحن مفتوح للأعضاء' : 'الشحن مقفول'}
            </button>
            <span className="text-[11px] text-white/40">
              الزرار ده هو اللي بيفتح صفحة الشحن. مقفول افتراضيًا، ومحتاج تحفظ بعد ما تغيّره.
            </span>
          </div>
          {config && config.routes.length > 0 ? (
            <div className="space-y-1">
              <p className="text-[11px] text-white/45">العضو بيشوف أرقام التحويل دي:</p>
              {config.routes.map((r) => (
                <p key={r.method} className="text-xs text-white/70">
                  {r.label}: <span className="font-bold text-white/90">{r.handle}</span>
                </p>
              ))}
            </div>
          ) : (
            <p className="rounded-lg border border-amber-500/25 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-200">
              صفحة الشحن مقفولة للأعضاء لأن مفيش رقم تحويل متسجل. ضيف رقم فودافون كاش أو إنستاباي من إعدادات المنصة.
            </p>
          )}
          {config && !config.open && (
            <p className="mt-2 text-[11px] text-white/45">
              {config.closedReason === 'DISABLED'
                ? 'الصفحة مقفولة بالزرار. افتحها بعد ما تتأكد إن رقم التحويل صح.'
                : config.closedReason === 'NO_RATE'
                  ? 'سعر الألف نقطة صفر، والصفحة مش هتفتح غير لما تحدد سعر.'
                  : 'مفيش رقم تحويل متسجل.'}
            </p>
          )}
        </div>
      </Panel>

      <Panel>
        <h2 className="mb-3 text-sm font-bold text-white">طلبات مستنية التأكيد ({data?.pending.length ?? 0})</h2>
        {loading ? (
          <State loading error={null} />
        ) : data && data.pending.length === 0 ? (
          <p className="py-6 text-center text-xs text-white/45">مفيش طلبات مستنية. أي طلب جديد من عضو هيظهر هنا أول ما يتحوّل الفلوس.</p>
        ) : (
          <table className="w-full">
            <thead>
              <tr className="border-b border-[color:var(--line)]">
                <Th>العضو</Th>
                <Th>النقاط</Th>
                <Th>المبلغ</Th>
                <Th>الطريقة</Th>
                <Th>بعت من</Th>
                <Th>الوقت</Th>
                <Th>قرار</Th>
              </tr>
            </thead>
            <tbody>
              {(data?.pending ?? []).map((r) => (
                <tr key={r.id} className="border-b border-[color:var(--line)]/50">
                  <Td>
                    @{r.user.username}
                    {typeof r.user.pointsBalance === 'number' && (
                      <span className="block text-[10px] text-white/35">رصيده: {r.user.pointsBalance.toLocaleString('en-US')}</span>
                    )}
                  </Td>
                  <Td>{r.points.toLocaleString('en-US')}</Td>
                  <Td>
                    {egp(r.amountCents)} {r.currency}
                  </Td>
                  <Td className="text-xs">{r.method}</Td>
                  <Td className="text-xs">{r.reference ?? '—'}</Td>
                  <Td className="text-xs">{ago(r.createdAt)}</Td>
                  <Td>
                    <div className="flex flex-col gap-1">
                      <input
                        className="input h-7 text-[11px]"
                        placeholder="ملاحظة (للرفض)"
                        value={reasons[r.id] ?? ''}
                        onChange={(e) => setReasons({ ...reasons, [r.id]: e.target.value })}
                      />
                      <div className="flex gap-1">
                        <button
                          className="btn btn-gold h-7 px-2 text-[11px]"
                          disabled={busy === r.id}
                          onClick={() => decide(r.id, true)}
                        >
                          المبلغ وصل
                        </button>
                        <button
                          className="btn btn-ghost h-7 px-2 text-[11px]"
                          disabled={busy === r.id}
                          onClick={() => decide(r.id, false)}
                        >
                          رفض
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
        {data && data.recent.length === 0 ? (
          <p className="py-6 text-center text-xs text-white/45">مفيش طلبات محسومة بعد.</p>
        ) : (
          <table className="w-full">
            <thead>
              <tr className="border-b border-[color:var(--line)]">
                <Th>العضو</Th>
                <Th>النقاط</Th>
                <Th>المبلغ</Th>
                <Th>الحالة</Th>
                <Th>ملاحظة</Th>
                <Th>اتحسم</Th>
              </tr>
            </thead>
            <tbody>
              {(data?.recent ?? []).map((r) => (
                <tr key={r.id} className="border-b border-[color:var(--line)]/50">
                  <Td>@{r.user.username}</Td>
                  <Td>{r.points.toLocaleString('en-US')}</Td>
                  <Td>
                    {egp(r.amountCents)} {r.currency}
                  </Td>
                  <Td>
                    <Badge tone={r.status === 'PAID' ? 'green' : r.status === 'REJECTED' ? 'red' : 'muted'}>
                      {STATUS_LABEL[r.status]}
                    </Badge>
                  </Td>
                  <Td className="text-xs">{r.reviewNote ?? '—'}</Td>
                  <Td className="text-xs">{r.decidedAt ? ago(r.decidedAt) : '—'}</Td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Panel>
    </div>
  );
}
