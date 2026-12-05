'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

type PayoutRequest = {
  id: string;
  amount: number;
  method: string;
  destination: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';
  rejectionReason: string | null;
  createdAt: string;
};

/** One stable key per attempt so a retry cannot hold the same commission twice. */
function pendingKey(): string {
  const store = typeof window !== 'undefined' ? window.sessionStorage : null;
  const existing = store?.getItem('club_agent_payout_key');
  if (existing) return existing;
  const fresh =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : `ap-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  store?.setItem('club_agent_payout_key', fresh);
  return fresh;
}

const T = {
  ar: {
    title: 'سحب عمولة الوكيل',
    hint: 'الحد الأدنى 10.00. يُخصم المبلغ من رصيد العمولة فورًا ويُصرف بعد مراجعة الإدارة.',
    amount: 'المبلغ',
    method: 'طريقة الاستلام',
    destination: 'بيانات الاستلام',
    submit: 'طلب سحب',
    sending: 'جارٍ الإرسال…',
    history: 'طلبات السحب',
    empty: 'لا توجد طلبات بعد.',
    status: { PENDING: 'قيد المراجعة', APPROVED: 'تم الصرف', REJECTED: 'مرفوض', CANCELLED: 'ملغي' },
    badAmount: 'أدخل مبلغًا صحيحًا لا يقل عن 10.00 ولا يزيد عن رصيدك.',
    badDest: 'أدخل بيانات الاستلام.',
    failed: 'تعذّر إنشاء الطلب.',
    methods: { BANK: 'تحويل بنكي', WALLET: 'محفظة إلكترونية', CRYPTO: 'عملة رقمية' },
  },
  en: {
    title: 'Withdraw agent commission',
    hint: 'Minimum 10.00. The amount is held from your commission balance immediately and paid after admin review.',
    amount: 'Amount',
    method: 'Payout method',
    destination: 'Payout details',
    submit: 'Request payout',
    sending: 'Sending…',
    history: 'Payout requests',
    empty: 'No requests yet.',
    status: { PENDING: 'Under review', APPROVED: 'Paid', REJECTED: 'Rejected', CANCELLED: 'Cancelled' },
    badAmount: 'Enter a valid amount of at least 10.00 and no more than your balance.',
    badDest: 'Enter your payout details.',
    failed: 'Could not create the request.',
    methods: { BANK: 'Bank transfer', WALLET: 'E-wallet', CRYPTO: 'Crypto' },
  },
} as const;

export function AgentPayoutForm({
  lang,
  currency,
  balance,
  requests,
}: {
  lang: 'ar' | 'en';
  currency: string;
  balance: number;
  requests: PayoutRequest[];
}) {
  const t = T[lang];
  const router = useRouter();
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<'BANK' | 'WALLET' | 'CRYPTO'>('BANK');
  const [destination, setDestination] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const money = (minor: number) =>
    `${(minor / 100).toLocaleString(lang === 'ar' ? 'ar-EG' : 'en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })} ${currency}`;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const minor = Math.round(Number(amount) * 100);
    if (!Number.isFinite(minor) || minor < 1000 || minor > balance) {
      setError(t.badAmount);
      return;
    }
    if (destination.trim().length < 4) {
      setError(t.badDest);
      return;
    }
    setBusy(true);
    try {
      const res = await fetch('/api/club/agent/payouts', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          amount: minor,
          method,
          destination: destination.trim(),
          requestId: pendingKey(),
        }),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok || !body?.ok) {
        setError(body?.error?.message ?? t.failed);
        return;
      }
      window.sessionStorage.removeItem('club_agent_payout_key');
      setAmount('');
      setDestination('');
      router.refresh();
    } catch {
      setError(t.failed);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
      <h2 className="text-lg font-semibold text-amber-200">{t.title}</h2>
      <p className="mt-1 text-xs text-white/50">{t.hint}</p>

      <form onSubmit={submit} className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-xs text-white/60">
          {t.amount}
          <input
            type="number"
            min="10"
            step="0.01"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-sm text-white outline-none focus:border-amber-300/50"
            placeholder="0.00"
          />
        </label>
        <label className="flex flex-col gap-1 text-xs text-white/60">
          {t.method}
          <select
            value={method}
            onChange={(e) => setMethod(e.target.value as 'BANK' | 'WALLET' | 'CRYPTO')}
            className="rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-sm text-white outline-none focus:border-amber-300/50"
          >
            <option value="BANK">{t.methods.BANK}</option>
            <option value="WALLET">{t.methods.WALLET}</option>
            <option value="CRYPTO">{t.methods.CRYPTO}</option>
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs text-white/60 sm:col-span-2">
          {t.destination}
          <input
            value={destination}
            onChange={(e) => setDestination(e.target.value)}
            className="rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-sm text-white outline-none focus:border-amber-300/50"
            placeholder={lang === 'ar' ? 'IBAN أو رقم المحفظة' : 'IBAN or wallet address'}
          />
        </label>
        {error && <p className="text-xs text-rose-300 sm:col-span-2">{error}</p>}
        <button
          type="submit"
          disabled={busy}
          className="rounded-lg bg-amber-300 px-4 py-2 text-sm font-semibold text-black transition hover:bg-amber-200 disabled:opacity-50 sm:col-span-2"
        >
          {busy ? t.sending : t.submit}
        </button>
      </form>

      <h3 className="mt-6 text-sm font-semibold text-white/80">{t.history}</h3>
      {requests.length === 0 ? (
        <p className="mt-2 text-xs text-white/40">{t.empty}</p>
      ) : (
        <div className="mt-2 overflow-x-auto">
          <table className="w-full text-start text-xs">
            <tbody>
              {requests.map((r) => (
                <tr key={r.id} className="border-t border-white/5">
                  <td className="py-2 pe-3 font-medium text-white/80">{money(r.amount)}</td>
                  <td className="py-2 pe-3 text-white/50">{t.methods[r.method as keyof typeof t.methods] ?? r.method}</td>
                  <td className="py-2 pe-3">
                    <span
                      className={
                        r.status === 'APPROVED'
                          ? 'text-emerald-300'
                          : r.status === 'REJECTED'
                            ? 'text-rose-300'
                            : 'text-amber-200'
                      }
                    >
                      {t.status[r.status]}
                    </span>
                    {r.status === 'REJECTED' && r.rejectionReason && (
                      <span className="ms-2 text-white/40">{r.rejectionReason}</span>
                    )}
                  </td>
                  <td className="py-2 text-white/40">
                    {new Date(r.createdAt).toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-US')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
