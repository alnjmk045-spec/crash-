'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { api, money } from '@/lib/client';
import type { Lang } from '@/lib/i18n';

export function DepositForm({ lang, min, max, currency }: { lang: Lang; min: number; max: number; currency: string }) {
  const ar = lang === 'ar';
  const router = useRouter();
  const [amount, setAmount] = useState(min);
  const [method, setMethod] = useState('AGENT_CASH');
  const [reference, setReference] = useState('');
  const [proofUrl, setProofUrl] = useState('');
  const [msg, setMsg] = useState<{ tone: 'good' | 'bad'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    setBusy(true);
    try {
      await api('/api/club/deposit', {
        method: 'POST',
        json: { amount, method, reference: reference.trim() || undefined, proofUrl: proofUrl.trim() || undefined }
      });
      setMsg({
        tone: 'good',
        text: ar
          ? 'تم إنشاء طلب الإيداع. سيُضاف الرصيد بعد مراجعة الإدارة أو تأكيد الوكيل.'
          : 'Deposit request created. The balance is added after staff review or agent confirmation.'
      });
      setReference('');
      setProofUrl('');
      router.refresh();
    } catch (err) {
      setMsg({ tone: 'bad', text: err instanceof Error ? err.message : ar ? 'فشل إنشاء الطلب' : 'Request failed' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="club-panel" onSubmit={submit}>
      <h2>{ar ? 'طلب إيداع' : 'Deposit request'}</h2>
      <p className="club-hint">
        {ar
          ? `الحد الأدنى ${money(min, currency)} والأقصى ${money(max, currency)}. لا تُضاف الأرصدة تلقائيًا: كل طلب يُراجع.`
          : `Minimum ${money(min, currency)}, maximum ${money(max, currency)}. Balances are never added automatically: every request is reviewed.`}
      </p>

      {msg && (
        <div className="club-alert" data-tone={msg.tone} style={{ marginBottom: 14 }}>
          {msg.text}
        </div>
      )}

      <div className="club-field">
        <label htmlFor="d-amount">{ar ? 'المبلغ' : 'Amount'}</label>
        <input
          id="d-amount"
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
        <label htmlFor="d-method">{ar ? 'طريقة الإيداع' : 'Method'}</label>
        <select id="d-method" className="club-select" value={method} onChange={(e) => setMethod(e.target.value)}>
          <option value="AGENT_CASH">{ar ? 'نقدًا عبر وكيل' : 'Cash through an agent'}</option>
          <option value="BANK_TRANSFER">{ar ? 'تحويل بنكي' : 'Bank transfer'}</option>
          <option value="CRYPTO">{ar ? 'عملة رقمية' : 'Crypto'}</option>
          <option value="CARD">{ar ? 'بطاقة' : 'Card'}</option>
        </select>
      </div>

      <div className="club-field">
        <label htmlFor="d-ref">{ar ? 'مرجع العملية (اختياري)' : 'Reference (optional)'}</label>
        <input id="d-ref" className="club-input" value={reference} onChange={(e) => setReference(e.target.value)} maxLength={120} />
      </div>

      <div className="club-field">
        <label htmlFor="d-proof">{ar ? 'رابط إثبات التحويل (اختياري)' : 'Proof link (optional)'}</label>
        <input id="d-proof" className="club-input" type="url" value={proofUrl} onChange={(e) => setProofUrl(e.target.value)} placeholder="https://…" />
      </div>

      <button type="submit" className="club-btn club-btn-gold" style={{ width: '100%' }} disabled={busy}>
        {busy ? (ar ? 'جارٍ الإرسال…' : 'Submitting…') : ar ? 'إرسال طلب الإيداع' : 'Submit deposit request'}
      </button>
    </form>
  );
}
