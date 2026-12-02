'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { api, ApiClientError } from '@/lib/client';

export default function VerifyEmailPage() {
  const [state, setState] = useState<'loading' | 'ok' | 'error'>('loading');
  const [msg, setMsg] = useState('');

  useEffect(() => {
    const token = new URLSearchParams(window.location.search).get('token') || '';
    if (!token) {
      setState('error');
      setMsg('الرابط ناقص.');
      return;
    }
    api<{ verified: boolean }>('/api/auth/verify-email/confirm', { method: 'POST', json: { token } })
      .then(() => setState('ok'))
      .catch((e) => {
        setState('error');
        setMsg(e instanceof ApiClientError ? e.message : 'تعذّر التأكيد.');
      });
  }, []);

  return (
    <div className="mx-auto max-w-md px-4 py-16 text-center">
      <div className="luxe-flat space-y-4 p-6">
        {state === 'loading' && <p className="text-white/70">جارٍ تأكيد البريد…</p>}
        {state === 'ok' && (
          <>
            <p className="font-display text-xl font-black gold-text">تم تأكيد بريدك ✓</p>
            <Link href="/account/security" className="btn-luxe inline-flex h-10 px-5">رجوع للأمان</Link>
          </>
        )}
        {state === 'error' && (
          <>
            <p className="text-red-300">{msg}</p>
            <Link href="/account/security" className="btn-ghost inline-flex h-10 px-5">اطلب رابط جديد</Link>
          </>
        )}
      </div>
    </div>
  );
}
