'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { api } from '@/lib/client';
import type { Lang } from '@/lib/i18n';

export function ClubLoginForm({ lang }: { lang: Lang }) {
  const ar = lang === 'ar';
  const router = useRouter();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await api('/api/club/auth/login', { method: 'POST', json: { identifier, password } });
      router.push('/club');
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : ar ? 'فشل تسجيل الدخول' : 'Sign-in failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="club-auth">
      <form className="club-auth-card" onSubmit={submit}>
        <span className="club-kicker">FORTRESS CLUB</span>
        <h1>{ar ? 'تسجيل دخول الكازينو' : 'Club sign-in'}</h1>
        <p className="club-hint">
          {ar
            ? 'هذا دخول منفصل عن حساب المنصة. لا تستخدم كلمة مرور المنصة إن لم تكن قد أنشأت حساب كازينو.'
            : 'This is separate from your platform account. A platform password will not work unless you created a Club account.'}
        </p>

        {error && (
          <div className="club-alert" data-tone="bad" style={{ marginBottom: 14 }}>
            {error}
          </div>
        )}

        <div className="club-field">
          <label htmlFor="club-id">{ar ? 'اسم المستخدم أو البريد' : 'Username or email'}</label>
          <input
            id="club-id"
            className="club-input"
            autoComplete="username"
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            required
          />
        </div>

        <div className="club-field">
          <label htmlFor="club-pw">{ar ? 'كلمة المرور' : 'Password'}</label>
          <input
            id="club-pw"
            className="club-input"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </div>

        <button type="submit" className="club-btn club-btn-gold" style={{ width: '100%' }} disabled={busy}>
          {busy ? (ar ? 'جارٍ الدخول…' : 'Signing in…') : ar ? 'دخول' : 'Sign in'}
        </button>

        <p style={{ marginBlockStart: 16, fontSize: 12, color: 'var(--c-faint)', textAlign: 'center' }}>
          {ar ? 'ليس لديك حساب؟ ' : 'No account yet? '}
          <Link href="/club/register" style={{ color: 'var(--c-gold)' }}>
            {ar ? 'افتح حساب كازينو' : 'Open a Club account'}
          </Link>
        </p>
        <p style={{ marginBlockStart: 6, fontSize: 11, color: 'var(--c-faint)', textAlign: 'center' }}>
          <Link href="/club/agent/login" style={{ color: 'var(--c-dim)' }}>
            {ar ? 'دخول الوكلاء' : 'Agent sign-in'}
          </Link>
        </p>
      </form>
    </div>
  );
}
