'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { api, ApiClientError } from '@/lib/client';

/**
 * Sign in, in the member's colours.
 *
 * This was the last gold screen on the platform, and it is the first one anyone
 * sees. It now wears the same material as the v5 floor: the deep blue page, the
 * #283858 card, one green action. The words and the fields are unchanged.
 *
 * It also honours `next`: a member who tapped a game and was sent here landed on
 * the old home page after signing in, because the redirect dropped the query.
 * Only a same-site path is followed.
 */
export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [needCode, setNeedCode] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [next, setNext] = useState('/');

  useEffect(() => {
    const raw = new URLSearchParams(window.location.search).get('next');
    if (raw && raw.startsWith('/') && !raw.startsWith('//')) setNext(raw);
  }, []);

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
      router.push(res?.needsAgeConfirmation ? '/age-confirm' : next);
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
    <div dir="rtl" className="min-h-[100dvh] bg-[#1d4268] text-white">
      <style>{`html,body{background:#1d4268}`}</style>

      <header className="mx-auto flex h-12 max-w-md items-center px-3">
        <Link href="/v5" className="text-[14px] font-black tracking-tight text-white">
          FORTRESS
        </Link>
        <Link href="/v5" className="ms-auto text-[11px] font-bold text-white/70">
          الرئيسية
        </Link>
      </header>

      <main className="mx-auto w-full max-w-md px-2 pb-10">
        <div className="rounded-lg bg-[#283858] p-4">
          <h1 className="text-[16px] font-bold leading-tight text-white">تسجيل الدخول</h1>
          <p className="mt-1 text-[11px] leading-relaxed text-white/60">سجّل الدخول لحسابك في فورتريس</p>

          <form onSubmit={submit} className="mt-4 space-y-3">
            <div>
              <label className="mb-1 block text-[11px] font-bold text-white/70">البريد الإلكتروني</label>
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="h-10 w-full rounded-md border border-white/10 bg-white/10 px-3 text-[12px] text-white placeholder:text-white/30 focus:border-[#7eac2f] focus:outline-none"
                placeholder="you@example.com"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-white/70">كلمة المرور</label>
              <input
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="h-10 w-full rounded-md border border-white/10 bg-white/10 px-3 text-[12px] text-white placeholder:text-white/30 focus:border-[#7eac2f] focus:outline-none"
                placeholder="••••••••"
              />
              <div className="mt-1.5 text-end">
                <Link href="/forgot-password" className="text-[11px] font-bold text-[#9ecb52]">
                  نسيت كلمة المرور؟
                </Link>
              </div>
            </div>

            {needCode && (
              <div>
                <label className="mb-1 block text-[11px] font-bold text-white/70">كود التحقق بخطوتين</label>
                <input
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  autoFocus
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  className="h-10 w-full rounded-md border border-white/10 bg-white/10 px-3 text-[12px] text-white placeholder:text-white/30 focus:border-[#7eac2f] focus:outline-none"
                  placeholder="123456"
                />
                <p className="mt-1 text-[10px] text-white/45">افتح تطبيق المصادقة، أو استخدم كود احتياطي.</p>
              </div>
            )}

            {error && (
              <p className="rounded-md border border-red-400/40 bg-red-500/15 px-2.5 py-1.5 text-[11px] text-red-200">{error}</p>
            )}

            <button
              type="submit"
              disabled={busy}
              className="h-10 w-full rounded-md bg-[#7eac2f] text-[13px] font-black text-white active:bg-[#6d9726] disabled:opacity-60"
            >
              {busy ? 'جارٍ الدخول…' : 'دخول'}
            </button>
          </form>

          <p className="mt-3 text-center text-[11px] text-white/50">
            ليس لديك حساب؟{' '}
            <Link href="/register" className="font-bold text-[#9ecb52]">
              أنشئ حسابًا
            </Link>
          </p>
        </div>

        <p className="mt-3 text-center text-[10px] leading-relaxed text-white/35">متشاركش كلمة المرور مع أي حد.</p>
      </main>
    </div>
  );
}
