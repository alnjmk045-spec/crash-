'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { api, ApiClientError } from '@/lib/client';
import { Logo } from '@/components/Logo';

export default function ResetPasswordPage() {
  const [token, setToken] = useState('');
  const [checking, setChecking] = useState(true);
  const [valid, setValid] = useState(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get('token') || '';
    setToken(t);
    if (!t) {
      setChecking(false);
      return;
    }
    api<{ valid: boolean; username?: string }>(`/api/auth/reset-password?token=${encodeURIComponent(t)}`)
      .then((r) => {
        setValid(r.valid);
        setUsername(r.username || '');
      })
      .catch(() => setValid(false))
      .finally(() => setChecking(false));
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (password.length < 8) {
      setError('كلمة المرور لازم 8 أحرف على الأقل.');
      return;
    }
    if (password !== confirm) {
      setError('كلمتا المرور غير متطابقتين.');
      return;
    }
    setBusy(true);
    try {
      await api('/api/auth/reset-password', { method: 'POST', json: { token, password } });
      setDone(true);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'تعذّر تغيير كلمة المرور');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto flex max-w-md flex-col items-center py-8">
      <Logo />
      <div className="panel mt-6 w-full p-6 sm:p-8">
        <h1 className="heading text-center">كلمة مرور جديدة</h1>
        <p className="muted mt-1 text-center">Set a new password</p>

        {checking ? (
          <p className="mt-8 text-center text-sm text-white/50">جارٍ التحقق من الرابط…</p>
        ) : done ? (
          <div className="mt-6 space-y-4 text-center">
            <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-jade-500/15 text-3xl">✅</div>
            <p className="text-sm font-bold text-white">تم تغيير كلمة المرور بنجاح</p>
            <p className="text-xs text-white/55">تقدر تسجّل الدخول بكلمة المرور الجديدة دلوقتي.</p>
            <Link href="/login" className="btn-gold block w-full">
              تسجيل الدخول
            </Link>
          </div>
        ) : !valid ? (
          <div className="mt-6 space-y-4 text-center">
            <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-ruby-500/15 text-3xl">⚠️</div>
            <p className="text-sm font-bold text-white">الرابط غير صالح أو انتهت صلاحيته</p>
            <p className="text-xs text-white/55">اطلب رابطًا جديدًا من صفحة استعادة كلمة المرور.</p>
            <Link href="/forgot-password" className="btn-gold block w-full">
              طلب رابط جديد
            </Link>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-6 space-y-4">
            {username && (
              <p className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-xs text-white/60">
                الحساب: <span className="font-bold text-gold-300">@{username}</span>
              </p>
            )}
            <div>
              <label className="label">كلمة المرور الجديدة</label>
              <input
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="input"
                placeholder="••••••••"
              />
            </div>
            <div>
              <label className="label">تأكيد كلمة المرور</label>
              <input
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                className="input"
                placeholder="••••••••"
              />
            </div>

            {error && (
              <p className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">{error}</p>
            )}

            <button type="submit" disabled={busy} className="btn-gold w-full">
              {busy ? 'جارٍ الحفظ…' : 'حفظ كلمة المرور'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
