'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

type State = { claimed: boolean; owner: { username: string; email: string } | null };

export default function SetupOwnerPage() {
  const [state, setState] = useState<State | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    fetch('/api/setup/owner')
      .then((r) => r.json())
      .then((b) => setState(b?.data ?? { claimed: true, owner: null }))
      .catch(() => setState({ claimed: true, owner: null }));
  }, []);

  async function claim() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/setup/owner', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ confirm: 'CLAIM-OWNER' })
      });
      const body = await res.json().catch(() => null);
      if (!res.ok || !body?.ok) {
        setError(body?.error?.message ?? 'تعذّر تنفيذ العملية / Could not claim');
        return;
      }
      setDone(true);
    } catch {
      setError('تعذّر تنفيذ العملية / Could not claim');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div dir="rtl" style={{ maxWidth: 620, margin: '60px auto', padding: '0 20px', fontFamily: 'system-ui, sans-serif' }}>
      <h1 style={{ fontSize: 26, fontWeight: 800, marginBottom: 8 }}>تعيين حساب المالك</h1>
      <p style={{ opacity: 0.7, lineHeight: 1.8, marginBottom: 24 }}>
        هذه الصفحة تعمل <strong>مرة واحدة فقط</strong>، وفقط عندما لا يوجد أي حساب مالك على المنصة.
        بعد تعيين المالك تُغلق نهائيًا.
      </p>

      {state === null && <p style={{ opacity: 0.6 }}>جارٍ التحقق…</p>}

      {state?.claimed && !done && (
        <div style={{ border: '1px solid #e5b567', background: 'rgba(229,181,103,0.08)', padding: 18, borderRadius: 12 }}>
          <strong>المنصة لها مالك بالفعل.</strong>
          {state.owner && (
            <div style={{ marginTop: 8, fontSize: 14, opacity: 0.8 }}>
              الحساب: {state.owner.username} — {state.owner.email}
            </div>
          )}
          <div style={{ marginTop: 12 }}>
            <Link href="/login" style={{ color: '#b8860b' }}>تسجيل الدخول</Link>
          </div>
        </div>
      )}

      {state && !state.claimed && !done && (
        <>
          <div style={{ border: '1px solid #ddd', padding: 18, borderRadius: 12, marginBottom: 18 }}>
            <p style={{ margin: 0, lineHeight: 1.8 }}>
              لازم تكون مسجّل دخول الأول. لو معندكش حساب،{' '}
              <Link href="/register" style={{ color: '#b8860b' }}>سجّل حساب جديد</Link>{' '}
              بنفس الإيميل اللي عايزه يكون إيميل المالك، وبعدها ارجع هنا.
            </p>
          </div>
          <button
            onClick={claim}
            disabled={busy}
            style={{
              background: '#111',
              color: '#e5b567',
              border: 'none',
              padding: '14px 28px',
              borderRadius: 10,
              fontSize: 16,
              fontWeight: 700,
              cursor: busy ? 'wait' : 'pointer',
              opacity: busy ? 0.6 : 1
            }}
          >
            {busy ? 'جارٍ التعيين…' : 'عيّن حسابي كمالك للمنصة'}
          </button>
        </>
      )}

      {done && (
        <div style={{ border: '1px solid #2e7d32', background: 'rgba(46,125,50,0.08)', padding: 18, borderRadius: 12 }}>
          <strong>تم. حسابك بقى مالك المنصة.</strong>
          <div style={{ marginTop: 12 }}>
            <Link href="/admin" style={{ color: '#2e7d32', fontWeight: 700 }}>افتح لوحة الإدارة ←</Link>
          </div>
        </div>
      )}

      {error && (
        <p style={{ color: '#c62828', marginTop: 16, lineHeight: 1.8 }}>{error}</p>
      )}
    </div>
  );
}
