'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { api } from '@/lib/client';
import { UGC_TERMS_AR, UGC_TERMS_EN } from '@/lib/ugc-terms-text';
import type { Lang } from '@/lib/i18n';

/**
 * Screens where a member can create or post content. The gate only asks here.
 */
const POSTING_PREFIXES = ['/messages', '/community', '/upload', '/videos', '/shorts', '/playlists', '/creators', '/studio', '/support/tickets'];

/**
 * The Google Play build's community-rules gate.
 *
 * Shown once, before a member posts anything, and enforced again in the API
 * (see src/lib/ugc-terms.ts): closing this sheet without accepting leaves the
 * posting endpoints closed, so the screen is a courtesy, not the gate.
 */
export default function UgcTermsGate({ lang }: { lang: Lang }) {
  const ar = lang === 'ar';
  const pathname = usePathname() || '';
  // Ask where content is actually created, not on every screen: a rules sheet
  // floating over the wallet, or over a 404, reads as an unfinished app.
  const onPostingSurface = POSTING_PREFIXES.some((p) => pathname === p || pathname.startsWith(p + '/'));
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

  if (state !== 'ask' || !onPostingSurface) return null;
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
          {ar ? 'الشروط الكاملة في ' : 'Full terms in '}
          <Link href="/terms" className="text-gold-300 underline">{ar ? 'صفحة الشروط' : 'the terms page'}</Link>
          {ar ? '، وسياسة الخصوصية في ' : ', the privacy policy in '}
          <Link href="/privacy" className="text-gold-300 underline">{ar ? 'صفحة الخصوصية' : 'the privacy page'}</Link>
          {ar ? '، وتقدر تحذف حسابك من ' : ', and you can delete your account from '}
          <Link href="/account/delete" className="text-gold-300 underline">{ar ? 'صفحة حذف الحساب' : 'the account deletion page'}</Link>
          {ar ? '.' : '.'}
        </p>
      </div>
    </div>
  );
}
