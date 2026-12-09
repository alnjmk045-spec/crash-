'use client';

import { useEffect, useState } from 'react';
import { api, ApiClientError } from '@/lib/client';

type St = { verified: boolean; email: string; configured: boolean };

export function VerifyEmailCard() {
  const [st, setSt] = useState<St | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    api<St>('/api/auth/verify-email').then(setSt).catch(() => setSt(null));
  }, []);

  if (!st) return null;

  async function send() {
    setBusy(true);
    setMsg(null);
    try {
      await api('/api/auth/verify-email', { method: 'POST' });
      setMsg({ ok: true, text: 'بعتنالك رابط التأكيد على بريدك. افتحه خلال 24 ساعة.' });
    } catch (e) {
      setMsg({ ok: false, text: e instanceof ApiClientError ? e.message : 'تعذّر الإرسال' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="luxe-flat space-y-2 p-4">
      <h2 className="font-display text-base font-black gold-text">تأكيد البريد الإلكتروني</h2>
      <p className="text-xs text-white/60" dir="ltr">{st.email}</p>
      {st.verified ? (
        <p className="text-sm font-bold text-emerald-300">البريد متأكد ✓</p>
      ) : (
        <>
          <p className="text-xs text-white/60">بريدك لسه مش متأكد. التأكيد بيحمي حسابك وبيساعد في استرجاع كلمة المرور.</p>
          <button type="button" disabled={busy || !st.configured} onClick={() => void send()} className="btn-luxe h-10 px-5 text-sm disabled:opacity-50">
            {busy ? 'جارٍ الإرسال…' : 'ابعت رابط التأكيد'}
          </button>
          {!st.configured && <p className="text-[11px] text-amber-300">إرسال البريد مش متفعّل على المنصة لسه (الإدارة لازم تضيف مفتاح مزود البريد).</p>}
        </>
      )}
      {msg && <p role="status" className={`text-xs font-bold ${msg.ok ? 'text-emerald-300' : 'text-red-300'}`}>{msg.text}</p>}
    </section>
  );
}
