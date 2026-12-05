'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { api, ApiClientError } from '@/lib/client';

/** Two-step inline confirm (the APK WebView blocks window.confirm). */
export function DeletePostButton({ postId, lang = 'ar' }: { postId: string; lang?: 'ar' | 'en' }) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  async function remove() {
    setBusy(true);
    setErr('');
    try {
      await api(`/api/community/posts/${postId}`, { method: 'DELETE' });
      router.push('/community');
      router.refresh();
    } catch (e) {
      setErr(e instanceof ApiClientError ? e.message : 'error');
      setBusy(false);
    }
  }

  if (!confirming) {
    return (
      <button type="button" className="chip text-[11px] text-red-300" onClick={() => setConfirming(true)}>
        {lang === 'ar' ? 'حذف المنشور' : 'Delete post'}
      </button>
    );
  }
  return (
    <span className="inline-flex items-center gap-2">
      <button type="button" className="chip text-[11px] text-red-300" onClick={remove} disabled={busy}>
        {busy ? '…' : lang === 'ar' ? 'تأكيد الحذف' : 'Confirm delete'}
      </button>
      <button type="button" className="chip text-[11px]" onClick={() => setConfirming(false)}>
        {lang === 'ar' ? 'إلغاء' : 'Cancel'}
      </button>
      {err ? <span className="text-[10px] text-red-300">{err}</span> : null}
    </span>
  );
}
