'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { api, ApiClientError } from '@/lib/client';
import { DobPicker } from '@/components/DobPicker';

type Me = { user: { id: string; dateOfBirth: string | null } | null };

/**
 * The one-time 18+ confirmation for accounts created before the gate existed.
 *
 * It is not a wall: the session is already set when this page opens, and
 * "مش دلوقتي" walks past it. The account is never deleted or suspended for
 * leaving the date empty, and no date is ever invented for it. Once the date is
 * confirmed the login route stops sending the member here.
 */
export default function AgeConfirmPage() {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [dob, setDob] = useState('');
  const [accept, setAccept] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    api<Me>('/api/auth/me')
      .then((res) => {
        if (!alive) return;
        if (!res?.user) {
          router.replace('/login?next=/age-confirm');
          return;
        }
        // Already declared: nothing to ask, never asked again.
        if (res.user.dateOfBirth) {
          router.replace('/');
          return;
        }
        setReady(true);
      })
      .catch(() => {
        if (alive) router.replace('/login?next=/age-confirm');
      });
    return () => {
      alive = false;
    };
  }, [router]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (!dob) {
      setError('تاريخ الميلاد مطلوب: اليوم والشهر والسنة.');
      return;
    }
    if (!accept) {
      setError('لازم تأكد إن عمرك 18 عامًا أو أكثر.');
      return;
    }
    setBusy(true);
    try {
      await api('/api/account/age-confirmation', {
        method: 'POST',
        json: { dateOfBirth: dob, confirmAdult: true }
      });
      router.push('/');
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'تعذّر تأكيد التاريخ');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto flex max-w-md flex-col items-center py-8">
      <div className="panel w-full p-6 sm:p-8">
        <h1 className="heading text-center">تأكيد العمر</h1>
        <p className="muted mt-1 text-center leading-relaxed">
          حسابك اتعمل قبل ما نطلب تاريخ الميلاد. محتاجينه مرة واحدة بس، عشان القاعدة تبقى واحدة
          على كل الحسابات.
        </p>

        {!ready ? (
          <p className="mt-6 text-center text-xs text-white/40">جارٍ التحميل…</p>
        ) : (
          <form onSubmit={submit} noValidate className="mt-6 space-y-4">
            <DobPicker
              value={dob}
              onChange={setDob}
              hint="لازم يكون عمرك 18 عامًا أو أكثر."
            />

            <label className="flex items-start gap-2 text-[11px] leading-relaxed text-white/55">
              <input
                type="checkbox"
                checked={accept}
                onChange={(e) => setAccept(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[#d4af37]"
              />
              <span>أؤكد أن عمري 18 عامًا أو أكثر، وأوافق على شروط الاستخدام وسياسة المحتوى.</span>
            </label>

            {error && (
              <p className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs leading-relaxed text-red-300">
                {error}
              </p>
            )}

            <button type="submit" disabled={busy} className="btn-gold w-full">
              {busy ? 'جارٍ التأكيد…' : 'تأكيد'}
            </button>

            <p className="text-center text-xs">
              <Link href="/" className="text-white/45 hover:text-white/70">
                مش دلوقتي
              </Link>
            </p>
          </form>
        )}
      </div>
    </div>
  );
}
