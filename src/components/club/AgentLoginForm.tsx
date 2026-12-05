'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { api } from '@/lib/client';
import type { Lang } from '@/lib/i18n';

export function AgentLoginForm({ lang }: { lang: Lang }) {
  const ar = lang === 'ar';
  const router = useRouter();
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setBusy(true);
    try {
      await api('/api/club/agent/auth/login', { method: 'POST', json: { code: code.trim().toUpperCase(), password } });
      router.replace('/club/agent');
      router.refresh();
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : ar ? 'فشل تسجيل الدخول' : 'Sign-in failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="club-auth">
      <form className="club-auth-card" onSubmit={submit}>
        <div className="club-brand" style={{ marginBottom: 14 }}>
          <span className="club-brand-mark">♛</span>
          <span>
            FORTRESS <em>CLUB</em>
          </span>
        </div>
        <h1 style={{ marginBottom: 6 }}>{ar ? 'دخول الوكلاء' : 'Agent sign-in'}</h1>
        <p className="club-hint" style={{ marginBottom: 18 }}>
          {ar
            ? 'هذه لوحة منفصلة للوكلاء. لا تستخدم بيانات حساب اللاعب ولا حساب المنصة.'
            : 'This is a separate agent console. Player and platform credentials do not work here.'}
        </p>

        {err && (
          <div className="club-alert" data-tone="bad" style={{ marginBottom: 14 }}>
            {err}
          </div>
        )}

        <div className="club-field">
          <label htmlFor="ag-code">{ar ? 'كود الوكيل' : 'Agent code'}</label>
          <input
            id="ag-code"
            className="club-input"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            autoComplete="username"
            placeholder="AG-XXXX"
            required
          />
        </div>

        <div className="club-field">
          <label htmlFor="ag-pass">{ar ? 'كلمة المرور' : 'Password'}</label>
          <input
            id="ag-pass"
            className="club-input"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            required
          />
        </div>

        <button type="submit" className="club-btn club-btn-gold" style={{ width: '100%' }} disabled={busy}>
          {busy ? (ar ? 'جارٍ الدخول…' : 'Signing in…') : ar ? 'دخول' : 'Sign in'}
        </button>

        <p className="club-hint" style={{ marginTop: 16, textAlign: 'center' }}>
          {ar ? 'لاعب؟' : 'A player?'}{' '}
          <Link href="/club/login" style={{ color: 'var(--c-gold-hi)' }}>
            {ar ? 'دخول اللاعبين' : 'Player sign-in'}
          </Link>
        </p>
      </form>
    </div>
  );
}
