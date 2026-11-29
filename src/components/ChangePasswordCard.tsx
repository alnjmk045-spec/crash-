'use client';

import { useState } from 'react';
import { api, ApiClientError } from '@/lib/client';

export function ChangePasswordCard() {
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr('');
    setMsg('');
    if (next.length < 8) {
      setErr('كلمة المرور الجديدة لازم 8 أحرف على الأقل.');
      return;
    }
    if (next !== confirm) {
      setErr('كلمتا المرور غير متطابقتين.');
      return;
    }
    setBusy(true);
    try {
      await api('/api/auth/change-password', {
        method: 'POST',
        json: { currentPassword: current, newPassword: next }
      });
      setMsg('تم تغيير كلمة المرور بنجاح ✅');
      setCurrent('');
      setNext('');
      setConfirm('');
      setOpen(false);
    } catch (e2) {
      setErr(e2 instanceof ApiClientError ? e2.message : 'تعذّر تغيير كلمة المرور');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="panel p-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-semibold">كلمة المرور</h2>
          <p className="muted mt-1 text-xs">غيّر كلمة المرور بشكل دوري لحماية حسابك.</p>
        </div>
        <button onClick={() => setOpen((v) => !v)} className="btn btn-ghost text-xs">
          {open ? 'إلغاء' : 'تغيير'}
        </button>
      </div>

      {msg && <p className="mt-3 rounded-xl border border-jade-500/30 bg-jade-500/10 px-3 py-2 text-xs text-jade-300">{msg}</p>}

      {open && (
        <form onSubmit={submit} className="mt-4 space-y-3">
          <div>
            <label className="label">كلمة المرور الحالية</label>
            <input
              type="password"
              required
              autoComplete="current-password"
              value={current}
              onChange={(e) => setCurrent(e.target.value)}
              className="input"
            />
          </div>
          <div>
            <label className="label">كلمة المرور الجديدة</label>
            <input
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={next}
              onChange={(e) => setNext(e.target.value)}
              className="input"
            />
          </div>
          <div>
            <label className="label">تأكيد كلمة المرور الجديدة</label>
            <input
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              className="input"
            />
          </div>
          {err && <p className="text-xs text-red-300">{err}</p>}
          <button type="submit" disabled={busy} className="btn-gold w-full">
            {busy ? 'جارٍ الحفظ…' : 'حفظ كلمة المرور'}
          </button>
        </form>
      )}
    </div>
  );
}
