'use client';

import { useEffect, useState } from 'react';
import { api, ApiClientError } from '@/lib/client';
import { VerifiedCheck } from '@/components/UserBadges';

type Request = {
  id: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  reason: string;
  proofUrl: string | null;
  adminNote: string | null;
  createdAt: string;
};

type State = {
  verified: boolean;
  verifiedAt: string | null;
  note: string | null;
  request: Request | null;
};

const STATUS_LABEL: Record<Request['status'], string> = {
  PENDING: 'قيد المراجعة ⏳',
  APPROVED: 'تم القبول ✅',
  REJECTED: 'مرفوض ❌'
};

/** Lets a user request the blue verification check and tracks the outcome. */
export function VerificationCard() {
  const [state, setState] = useState<State | null>(null);
  const [reason, setReason] = useState('');
  const [proofUrl, setProofUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  function load() {
    api<State>('/api/verification')
      .then(setState)
      .catch(() => setState(null));
  }

  useEffect(load, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    setMsg(null);
    try {
      await api('/api/verification', {
        method: 'POST',
        json: { reason, proofUrl: proofUrl.trim() || undefined }
      });
      setMsg('تم إرسال طلب التوثيق — هيتم مراجعته قريبًا.');
      setReason('');
      setProofUrl('');
      load();
    } catch (e2) {
      setErr(e2 instanceof ApiClientError ? e2.message : 'تعذّر إرسال الطلب');
    } finally {
      setBusy(false);
    }
  }

  if (!state) return null;

  if (state.verified) {
    return (
      <div className="panel p-5">
        <h2 className="mb-2 flex items-center gap-2 font-semibold">
          التوثيق <VerifiedCheck size={16} />
        </h2>
        <p className="text-xs leading-relaxed text-emerald-300">
          حسابك موثّق — الشارة الزرقاء ظاهرة جنب اسمك في كل مكان.
        </p>
      </div>
    );
  }

  const pending = state.request?.status === 'PENDING';

  return (
    <div className="panel p-5">
      <h2 className="mb-1 font-semibold">طلب توثيق</h2>
      <p className="muted mb-3 text-xs leading-relaxed">
        التوثيق بيضيف الشارة الزرقاء جنب اسمك. اشرح ليه حسابك يستحق التوثيق.
      </p>

      {state.request && (
        <div
          className={`mb-3 rounded-lg p-2.5 text-[11px] leading-relaxed ${
            state.request.status === 'PENDING'
              ? 'bg-amber-500/10 text-amber-200'
              : state.request.status === 'REJECTED'
                ? 'bg-red-500/10 text-red-300'
                : 'bg-emerald-500/10 text-emerald-300'
          }`}
        >
          <p className="font-semibold">{STATUS_LABEL[state.request.status]}</p>
          {state.request.adminNote && <p className="mt-1">ملاحظة الإدارة: {state.request.adminNote}</p>}
        </div>
      )}

      {!pending && (
        <form onSubmit={submit} className="space-y-2">
          <textarea
            className="input min-h-20 text-xs"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="مثال: صانع محتوى عندي قناة كبيرة وعايز أوثّق حسابي على المنصة"
            minLength={20}
            maxLength={800}
            required
          />
          <input
            className="input text-xs"
            value={proofUrl}
            onChange={(e) => setProofUrl(e.target.value)}
            placeholder="لينك إثبات (اختياري)"
          />
          <button className="btn btn-gold w-full text-xs" disabled={busy || reason.trim().length < 20}>
            {busy ? 'جارٍ الإرسال...' : 'إرسال الطلب'}
          </button>
        </form>
      )}

      {msg && <p className="mt-2 text-[11px] text-emerald-300">{msg}</p>}
      {err && <p className="mt-2 text-[11px] text-red-300">{err}</p>}
    </div>
  );
}
