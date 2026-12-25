'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { api, ApiClientError } from '@/lib/client';
import { Logo } from '@/components/Logo';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [needCode, setNeedCode] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await api<{ needsAgeConfirmation?: boolean }>('/api/auth/login', {
        method: 'POST',
        json: { email, password, ...(needCode ? { code } : {}) }
      });
      // An account created before the 18+ gate is asked once, here, and can
      // still walk past it: the session is live either way.
      router.push(res?.needsAgeConfirmation ? '/age-confirm' : '/');
      router.refresh();
    } catch (err) {
      if (err instanceof ApiClientError && err.code === 'TOTP_REQUIRED') {
        setNeedCode(true);
        setError('');
        return;
      }
      setError(err instanceof ApiClientError ? err.message : 'تعذّر تسجيل الدخول');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto flex max-w-md flex-col items-center py-8">
      {/* The header crest is already on screen; a second one here was the third. */}
      <div className="panel w-full p-6 sm:p-8">
        <h1 className="heading text-center">تسجيل الدخول</h1>
        <p className="muted mt-1 text-center">سجّل الدخول لحسابك في فورتريس</p>

        <form onSubmit={submit} className="mt-6 space-y-4">
          <div>
            <label className="label">البريد الإلكتروني</label>
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="input"
              placeholder="you@example.com"
            />
          </div>
          <div>
            <label className="label">كلمة المرور</label>
            <input
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="input"
              placeholder="••••••••"
            />
            <div className="mt-2 text-end">
              <Link href="/forgot-password" className="text-xs font-semibold text-gold-300 hover:text-gold-200">
                نسيت كلمة المرور؟
              </Link>
            </div>
          </div>

          {needCode && (
            <div>
              <label className="label">كود التحقق بخطوتين</label>
              <input
                inputMode="numeric"
                autoComplete="one-time-code"
                autoFocus
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
                className="input"
                placeholder="123456"
              />
              <p className="mt-1 text-[11px] text-white/40">افتح تطبيق المصادقة، أو استخدم كود احتياطي.</p>
            </div>
          )}

          {error && (
            <p className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
              {error}
            </p>
          )}

          <button type="submit" disabled={busy} className="btn-gold w-full">
            {busy ? 'جارٍ الدخول…' : 'دخول'}
          </button>
        </form>

        <p className="mt-5 text-center text-xs text-white/45">
          ليس لديك حساب؟{' '}
          <Link href="/register" className="font-semibold text-gold-300 hover:text-gold-200">
            أنشئ حسابًا
          </Link>
        </p>
      </div>
      <p className="mt-4 max-w-sm text-center text-[11px] leading-relaxed text-white/30">
        متشاركش كلمة المرور مع أي حد.
      </p>
    </div>
  );
}
