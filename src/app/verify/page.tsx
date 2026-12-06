'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api, ApiClientError } from '@/lib/client';

type Request = {
  id: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  reason: string;
  proofUrl: string | null;
  adminNote: string | null;
  feePoints: number;
  feeRefundedAt: string | null;
  createdAt: string;
};

type Payload = {
  verified: boolean;
  verifiedAt: string | null;
  note: string | null;
  request: Request | null;
  feePoints: number;
};

const pts = (n: number) => n.toLocaleString('en-US');

const dateAr = (iso: string) =>
  new Date(iso).toLocaleDateString('ar-EG', { day: 'numeric', month: 'long', year: 'numeric' });

const STATUS: Record<string, { label: string; tone: string }> = {
  PENDING: { label: 'قيد المراجعة', tone: 'text-amber-300' },
  APPROVED: { label: 'مقبول', tone: 'text-emerald-300' },
  REJECTED: { label: 'مرفوض', tone: 'text-red-300' }
};

export default function VerifyPage() {
  const [data, setData] = useState<Payload | null>(null);
  const [price, setPrice] = useState(5000);
  const [balance, setBalance] = useState<number | null>(null);
  const [reason, setReason] = useState('');
  const [proofUrl, setProofUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [needLogin, setNeedLogin] = useState(false);

  function load() {
    api<Payload>('/api/verification')
      .then((r) => {
        setData(r);
        if (typeof r.feePoints === 'number') setPrice(r.feePoints);
        setNeedLogin(false);
      })
      .catch((e) => {
        if (e instanceof ApiClientError && e.status === 401) setNeedLogin(true);
        else setErr(e instanceof ApiClientError ? e.message : 'تعذّر تحميل حالة التوثيق');
      });
    api<{ balance: number }>('/api/store/points')
      .then((r) => setBalance(r.balance))
      .catch(() => setBalance(null));
  }

  useEffect(() => {
    load();
  }, []);

  async function submit() {
    setBusy(true);
    setErr('');
    setMsg('');
    try {
      await api('/api/verification', { method: 'POST', json: { reason, proofUrl } });
      setMsg(`طلبك اتبعت. اتخصم ${pts(price)} نقطة، وهترجع لك بالكامل لو الطلب اترفض.`);
      setReason('');
      setProofUrl('');
      load();
    } catch (e) {
      setErr(e instanceof ApiClientError ? e.message : 'تعذّر إرسال الطلب');
    } finally {
      setBusy(false);
    }
  }

  const req = data?.request ?? null;
  const status = req ? STATUS[req.status] : null;
  const canSubmit = !data?.verified && req?.status !== 'PENDING';

  return (
    <div className="mx-auto max-w-2xl space-y-5 py-6">
      <header>
        <p className="eyebrow">توثيق</p>
        <h1 className="display-lg mt-2 !text-2xl">الشارة الزرقاء</h1>
        <p className="lede mt-2">
          شارة التوثيق بتظهر جنب اسمك في كل مكان على المنصة. الطلب بيتراجع من الإدارة، والرسوم بترجع
          بالكامل لو اترفض.
        </p>
      </header>

      {err && <div className="panel border-red-500/40 p-3 text-sm text-red-300">{err}</div>}
      {msg && <div className="panel border-emerald-500/40 p-3 text-sm text-emerald-300">{msg}</div>}

      {needLogin && (
        <div className="panel space-y-3 p-5 text-center">
          <p className="text-sm font-bold text-white">سجّل الدخول الأول</p>
          <p className="muted text-xs">الطلب محتاج حساب على المنصة.</p>
          <Link href="/login" className="btn btn-luxe inline-flex h-9 px-4 text-xs">
            تسجيل الدخول
          </Link>
        </div>
      )}

      {data?.verified && (
        <div className="panel space-y-2 border-emerald-500/40 p-5 text-center">
          <p className="text-sm font-black text-emerald-300">حسابك موثّق ✅</p>
          {data.verifiedAt && <p className="muted text-[11px]">اتوثّق في {dateAr(data.verifiedAt)}</p>}
        </div>
      )}

      {req && status && (
        <section className="panel space-y-2 p-4">
          <div className="flex items-center justify-between">
            <p className="eyebrow">آخر طلب</p>
            <span className={`text-xs font-bold ${status.tone}`}>{status.label}</span>
          </div>
          <p className="muted text-[11px]">اتبعت في {dateAr(req.createdAt)}</p>
          <p className="text-sm text-white">{req.reason}</p>
          {req.feePoints > 0 && (
            <p className="muted text-[11px]">
              الرسوم {pts(req.feePoints)} نقطة
              {req.feeRefundedAt ? ' — اترجعت لك' : ''}
            </p>
          )}
          {req.adminNote && <p className="text-xs text-amber-200">ملاحظة الإدارة: {req.adminNote}</p>}
        </section>
      )}

      {data && canSubmit && !needLogin && (
        <section className="panel space-y-3 p-4">
          <div className="flex items-center justify-between text-sm">
            <span className="muted">رسوم الطلب</span>
            <span className="font-black text-gold-300">{pts(price)} نقطة</span>
          </div>
          {balance !== null && (
            <div className="flex items-center justify-between text-sm">
              <span className="muted">رصيدك</span>
              <span className={balance >= price ? 'text-white' : 'text-red-300'}>{pts(balance)} نقطة</span>
            </div>
          )}
          {balance !== null && balance < price && (
            <p className="rounded-xl border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-200">
              ناقصك {pts(price - balance)} نقطة عشان تبعت الطلب. اجمع النقاط من «اكسب» وبعدين ارجع هنا.
            </p>
          )}
          <div>
            <label className="muted text-[11px]">ليه حسابك يستاهل التوثيق؟</label>
            <textarea
              className="input mt-1 w-full"
              rows={4}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              maxLength={800}
              placeholder="اكتب ٢٠ حرف على الأقل — مين أنت، وإيه اللي بتقدمه."
            />
          </div>
          <div>
            <label className="muted text-[11px]">لينك إثبات (اختياري)</label>
            <input
              className="input mt-1 w-full"
              value={proofUrl}
              onChange={(e) => setProofUrl(e.target.value)}
              placeholder="https://"
              inputMode="url"
            />
          </div>
          <button
            className="btn btn-luxe w-full"
            disabled={busy || reason.trim().length < 20 || (balance !== null && balance < price)}
            onClick={submit}
          >
            {busy ? 'بيبعت…' : `ابعت الطلب وادفع ${pts(price)} نقطة`}
          </button>
          <p className="muted text-[11px]">
            النقاط بس. لو الإدارة رفضت الطلب، الرسوم بترجع لحسابك كاملة.
          </p>
          {balance !== null && balance < price && (
            <Link href="/earn" className="btn btn-ghost h-9 w-full text-xs">
              اجمع نقاط
            </Link>
          )}
        </section>
      )}
    </div>
  );
}
