'use client';

import { useState } from 'react';
import { api, ApiClientError } from '@/lib/client';

export function HelpFeedback({ slug, signedIn, lang = 'ar', initialHelpful = 0 }: { slug: string; signedIn: boolean; lang?: 'ar' | 'en'; initialHelpful?: number }) {
  const [sent, setSent] = useState<null | boolean>(null);
  const [helpful, setHelpful] = useState(initialHelpful);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  if (!signedIn) return <p className="muted text-xs">{lang === 'ar' ? 'سجّل الدخول عشان تقيّم المقال.' : 'Sign in to rate this article.'}</p>;

  async function vote(value: boolean) {
    if (busy) return;
    setBusy(true);
    setErr('');
    try {
      const r = await api<{ voted: boolean; changed: boolean }>(`/api/help/articles/${slug}/feedback`, { method: 'POST', json: { helpful: value } });
      setSent(r.voted);
      if (r.changed && value) setHelpful((n) => n + 1);
    } catch (e) {
      setErr(e instanceof ApiClientError ? e.message : lang === 'ar' ? 'تعذّر تسجيل رأيك' : 'Could not record your vote');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="panel flex flex-wrap items-center gap-3 p-3">
      {sent === null ? (
        <>
          <span className="text-xs text-white/70">{lang === 'ar' ? 'المقال ده ساعدك؟' : 'Was this article helpful?'}</span>
          <button type="button" className="chip" onClick={() => vote(true)} disabled={busy}>
            👍 {lang === 'ar' ? 'أيوه' : 'Yes'} · {helpful}
          </button>
          <button type="button" className="chip" onClick={() => vote(false)} disabled={busy}>
            👎 {lang === 'ar' ? 'لأ' : 'No'}
          </button>
        </>
      ) : (
        <span className="text-xs text-emerald-300">{lang === 'ar' ? 'شكرًا لتقييمك.' : 'Thanks for the feedback.'}</span>
      )}
      {err ? <span className="text-[11px] text-red-300">{err}</span> : null}
    </div>
  );
}
