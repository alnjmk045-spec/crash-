'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { api } from '@/lib/client';
import { CountrySelect } from '@/components/CountrySelect';
import type { Lang } from '@/lib/i18n';

export function ClubRegisterForm({ lang, detectedCountry }: { lang: Lang; detectedCountry?: string | null }) {
  const ar = lang === 'ar';
  const router = useRouter();
  const [form, setForm] = useState({
    username: '',
    email: '',
    password: '',
    country: detectedCountry || '',
    dateOfBirth: '',
    agentCode: '',
    acceptTerms: false
  });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function set<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!form.acceptTerms) {
      setError(ar ? 'يجب الموافقة على الشروط وتأكيد أنك 18+' : 'You must accept the terms and confirm you are 18+');
      return;
    }
    setBusy(true);
    try {
      await api('/api/club/auth/register', {
        method: 'POST',
        json: {
          username: form.username,
          email: form.email,
          password: form.password,
          country: form.country,
          dateOfBirth: form.dateOfBirth,
          agentCode: form.agentCode.trim() || undefined,
          acceptTerms: true
        }
      });
      router.push('/club');
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : ar ? 'فشل إنشاء الحساب' : 'Could not create the account');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="club-auth">
      <form className="club-auth-card" onSubmit={submit}>
        <span className="club-kicker">FORTRESS CLUB</span>
        <h1>{ar ? 'حساب كازينو جديد' : 'New Club account'}</h1>
        <p className="club-hint">
          {ar
            ? 'حساب مستقل تمامًا عن حساب المنصة. لا يتم ربط رصيد الكازينو بنقاط المنصة، والسحب يتطلب التحقق من الهوية.'
            : 'Fully independent from your platform account. Club balance is never linked to platform points, and withdrawals require identity verification.'}
        </p>

        {error && (
          <div className="club-alert" data-tone="bad" style={{ marginBottom: 14 }}>
            {error}
          </div>
        )}

        <div className="club-field">
          <label htmlFor="r-user">{ar ? 'اسم المستخدم' : 'Username'}</label>
          <input
            id="r-user"
            className="club-input"
            value={form.username}
            onChange={(e) => set('username', e.target.value)}
            pattern="[A-Za-z0-9_]{3,24}"
            title={ar ? '3-24 حرفًا إنجليزيًا أو رقمًا أو _' : '3-24 letters, digits or underscore'}
            required
          />
        </div>

        <div className="club-field">
          <label htmlFor="r-email">{ar ? 'البريد الإلكتروني' : 'Email'}</label>
          <input
            id="r-email"
            className="club-input"
            type="email"
            autoComplete="email"
            value={form.email}
            onChange={(e) => set('email', e.target.value)}
            required
          />
        </div>

        <div className="club-field">
          <label htmlFor="r-pw">{ar ? 'كلمة المرور' : 'Password'}</label>
          <input
            id="r-pw"
            className="club-input"
            type="password"
            autoComplete="new-password"
            minLength={8}
            value={form.password}
            onChange={(e) => set('password', e.target.value)}
            required
          />
        </div>

        <div className="club-row">
          <div className="club-field">
            <label>{ar ? 'الدولة' : 'Country'}</label>
            <CountrySelect value={form.country} onChange={(c) => set('country', c)} lang={lang} detected={detectedCountry} />
          </div>
          <div className="club-field">
            <label htmlFor="r-dob">{ar ? 'تاريخ الميلاد' : 'Date of birth'}</label>
            <input
              id="r-dob"
              className="club-input"
              type="text"
              inputMode="numeric"
              placeholder="سنة-شهر-يوم، مثال 1998-05-14"
              dir="ltr"
              value={form.dateOfBirth}
              onChange={(e) => set('dateOfBirth', e.target.value)}
              required
            />
          </div>
        </div>

        <div className="club-field">
          <label htmlFor="r-agent">{ar ? 'كود الوكيل (اختياري)' : 'Agent code (optional)'}</label>
          <input
            id="r-agent"
            className="club-input"
            value={form.agentCode}
            onChange={(e) => set('agentCode', e.target.value)}
            placeholder="AG-XXXX"
          />
        </div>

        <label style={{ display: 'flex', gap: 9, alignItems: 'flex-start', fontSize: 12, color: 'var(--c-dim)', marginBottom: 16 }}>
          <input
            type="checkbox"
            checked={form.acceptTerms}
            onChange={(e) => set('acceptTerms', e.target.checked)}
            style={{ marginTop: 3 }}
          />
          <span>
            {ar
              ? 'أؤكد أن عمري 18 عامًا أو أكثر، وأوافق على قواعد اللعب والخصوصية، وأفهم أن اللعب قد يؤدي إلى خسارة المال وأنه لا يوجد ربح مضمون.'
              : 'I confirm I am 18 or older, accept the game rules and privacy policy, and understand that play can lose money and that no profit is guaranteed.'}
          </span>
        </label>

        <button type="submit" className="club-btn club-btn-gold" style={{ width: '100%' }} disabled={busy}>
          {busy ? (ar ? 'جارٍ الإنشاء…' : 'Creating…') : ar ? 'إنشاء الحساب' : 'Create account'}
        </button>

        <p style={{ marginBlockStart: 16, fontSize: 12, color: 'var(--c-faint)', textAlign: 'center' }}>
          {ar ? 'لديك حساب بالفعل؟ ' : 'Already have an account? '}
          <Link href="/club/login" style={{ color: 'var(--c-gold)' }}>
            {ar ? 'تسجيل الدخول' : 'Sign in'}
          </Link>
        </p>
      </form>
    </div>
  );
}
