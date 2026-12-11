'use client';
import { useEffect, useState } from 'react';
import { api } from '@/lib/client';
import { UGC_TERMS_AR, UGC_TERMS_EN } from '@/lib/ugc-terms-text';
import type { Lang } from '@/lib/i18n';

/**
 * The Google Play build's community-rules gate.
 *
 * Shown once, before a member posts anything, and enforced again in the API
 * (see src/lib/ugc-terms.ts): closing this sheet without accepting leaves the
 * posting endpoints closed, so the screen is a courtesy, not the gate.
 */
export default function UgcTermsGate({ lang }: { lang: Lang }) {
  const ar = lang === 'ar';
  const [state, setState] = useState<'loading' | 'hidden' | 'ask'>('loading');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    api<{ active: boolean; accepted: boolean }>('/api/account/ugc-terms')
      .then((r) => {
        if (!alive) return;
        setState(r.active && !r.accepted ? 'ask' : 'hidden');
      })
      .catch(() => alive && setState('hidden'));
    return () => {
      alive = false;
    };
  }, []);

  async function accept() {
    setBusy(true);
    setError('');
    try {
      await api('/api/account/ugc-terms', { method: 'POST', json: {} });
      setState('hidden');
    } catch {
      setError(ar ? 'تعذّر الحفظ — جرّب تاني.' : 'Could not save — try again.');
    } finally {
      setBusy(false);
    }
  }

  if (state !== 'ask') return null;
  const rules = ar ? UGC_TERMS_AR : UGC_TERMS_EN;

  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/70 p-4 sm:items-center" role="dialog" aria-modal="true">
      <div className="panel w-full max-w-md p-5">
        <h2 className="font-display text-base font-bold text-white">
          {ar ? 'قواعد المحتوى في المجتمع' : 'Community content rules'}
        </h2>
        <p className="mt-1 text-[11px] leading-relaxed text-white/50">
          {ar
            ? 'لازم توافق على القواعد دي قبل ما تنشر أو تعلّق أو تبعت رسائل.'
            : 'You need to accept these rules before you post, comment or send messages.'}
        </p>
        <ul className="mt-3 max-h-64 space-y-2 overflow-y-auto text-[12px] leading-relaxed text-white/70">
          {rules.map((r) => (
            <li key={r} className="flex gap-2">
              <span className="text-gold-400">•</span>
              <span>{r}</span>
            </li>
          ))}
        </ul>
        {error && <p className="mt-2 text-xs text-red-300">{error}</p>}
        <div className="mt-4 flex gap-2">
          <button className="btn-gold flex-1" disabled={busy} onClick={accept}>
            {busy ? (ar ? 'جارٍ الحفظ…' : 'Saving…') : ar ? 'أوافق على القواعد' : 'I accept the rules'}
          </button>
          <button className="btn-ghost" onClick={() => setState('hidden')}>
            {ar ? 'لاحقًا' : 'Later'}
          </button>
        </div>
        <p className="mt-3 text-[10px] leading-relaxed text-white/35">
          {ar
            ? 'تقدر تقرأ الشروط كاملة في /terms، وسياسة الخصوصية في /privacy، وتقدر تحذف حسابك من /account/delete.'
            : 'Full terms at /terms, privacy policy at /privacy, and you can delete your account at /account/delete.'}
        </p>
      </div>
    </div>
  );
}
