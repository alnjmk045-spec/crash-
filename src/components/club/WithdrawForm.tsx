'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { api, money } from '@/lib/client';
import type { Lang } from '@/lib/i18n';

/**
 * One stable idempotency key per withdrawal attempt. It is kept in
 * sessionStorage so that a retry after a dropped connection re-uses the same
 * key and the server can never hold the same funds twice.
 */
function pendingKey(): string {
  const store = typeof window !== 'undefined' ? window.sessionStorage : null;
  const existing = store?.getItem('club_pending_withdraw');
  if (existing) return existing;
  const fresh = typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `w-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  store?.setItem('club_pending_withdraw', fresh);
  return fresh;
}

export function WithdrawForm({
  lang,
  min,
  max,
  currency,
  available,
  kycStatus,
  liveMode
}: {
  lang: Lang;
  min: number;
  max: number;
  currency: string;
  available: number;
  kycStatus: string;
  liveMode: boolean;
}) {
  const ar = lang === 'ar';
  const router = useRouter();
  const [amount, setAmount] = useState(min);
  const [method, setMethod] = useState('BANK_TRANSFER');
  const [destination, setDestination] = useState('');
  const [msg, setMsg] = useState<{ tone: 'good' | 'bad' | 'warn'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const blocked = !liveMode || kycStatus !== 'VERIFIED';

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    setBusy(true);
    try {
      await api('/api/club/withdraw', { method: 'POST', json: { amount, method, destination, requestId: pendingKey() } });
      if (typeof window !== 'undefined') window.sessionStorage.removeItem('club_pending_withdraw');
      setMsg({
        tone: 'good',
        text: ar
          ? 'تم حجز المبلغ وإرسال الطلب للمراجعة. لن يخرج المال قبل الموافقة.'
          : 'The amount is now on hold and the request is queued for review. Funds leave only after approval.'
      });
      setDestination('');
      router.refresh();
    } catch (err) {
      setMsg({ tone: 'bad', text: err instanceof Error ? err.message : ar ? 'فشل إنشاء الطلب' : 'Request failed' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="club-panel" onSubmit={submit}>
      <h2>{ar ? 'طلب سحب' : 'Withdrawal request'}</h2>
      <p className="club-hint">
        {ar
          ? `المتاح ${money(available, currency)}. الحد الأدنى ${money(min, currency)}. يُحجز المبلغ فورًا ويُعاد تلقائيًا إن رُفض الطلب.`
          : `Available ${money(available, currency)}. Minimum ${money(min, currency)}. The amount is held immediately and returned automatically if the request is rejected.`}
      </p>

      {blocked && (
        <div className="club-alert" data-tone="warn" style={{ marginBottom: 14 }}>
          {!liveMode
            ? ar
              ? 'السحب معطّل في الوضع التجريبي. الأرصدة الحالية أرصدة اختبار ولا تُصرف.'
              : 'Withdrawals are disabled in sandbox mode. Current balances are test credits and cannot be paid out.'
            : ar
              ? 'يجب توثيق الهوية (KYC) أولًا من صفحة الحساب قبل طلب السحب.'
              : 'Identity verification (KYC) must be completed on the account page before requesting a withdrawal.'}
        </div>
      )}

      {msg && (
        <div className="club-alert" data-tone={msg.tone} style={{ marginBottom: 14 }}>
          {msg.text}
        </div>
      )}

      <div className="club-field">
        <label htmlFor="w-amount">{ar ? 'المبلغ' : 'Amount'}</label>
        <input
          id="w-amount"
          className="club-input"
          type="number"
          min={min}
          max={max}
          step={100}
          value={amount}
          onChange={(e) => setAmount(Math.floor(Number(e.target.value) || 0))}
          required
        />
      </div>

      <div className="club-field">
        <label htmlFor="w-method">{ar ? 'طريقة السحب' : 'Method'}</label>
        <select id="w-method" className="club-select" value={method} onChange={(e) => setMethod(e.target.value)}>
          <option value="BANK_TRANSFER">{ar ? 'تحويل بنكي' : 'Bank transfer'}</option>
          <option value="AGENT_CASH">{ar ? 'نقدًا عبر وكيل' : 'Cash through an agent'}</option>
          <option value="CRYPTO">{ar ? 'عملة رقمية' : 'Crypto'}</option>
        </select>
      </div>

      <div className="club-field">
        <label htmlFor="w-dest">{ar ? 'بيانات الاستلام' : 'Destination details'}</label>
        <input
          id="w-dest"
          className="club-input"
          value={destination}
          onChange={(e) => setDestination(e.target.value)}
          placeholder={ar ? 'IBAN أو رقم المحفظة أو اسم الوكيل' : 'IBAN, wallet address or agent name'}
          required
        />
      </div>

      <button type="submit" className="club-btn club-btn-gold" style={{ width: '100%' }} disabled={busy || blocked}>
        {busy ? (ar ? 'جارٍ الإرسال…' : 'Submitting…') : ar ? 'طلب السحب' : 'Request withdrawal'}
      </button>
    </form>
  );
}
