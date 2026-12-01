'use client';

import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { api, ApiClientError } from '@/lib/client';

export function TwoFactorCard() {
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [secret, setSecret] = useState('');
  const [uri, setUri] = useState('');
  const [qr, setQr] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [backup, setBackup] = useState<string[]>([]);
  const [disabling, setDisabling] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    api<{ user: { totpEnabled?: boolean } | null }>('/api/auth/me')
      .then((r) => setEnabled(!!r.user?.totpEnabled))
      .catch(() => setEnabled(false));
  }, []);

  useEffect(() => {
    if (!uri) {
      setQr('');
      return;
    }
    QRCode.toDataURL(uri, { margin: 1, width: 200 })
      .then(setQr)
      .catch(() => setQr(''));
  }, [uri]);

  async function run(fn: () => Promise<void>) {
    setErr('');
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      setErr(e instanceof ApiClientError ? e.message : 'حصلت مشكلة');
    } finally {
      setBusy(false);
    }
  }

  const start = () =>
    run(async () => {
      const r = await api<{ secret: string; otpauthUri: string }>('/api/auth/2fa/setup', { method: 'POST' });
      setSecret(r.secret);
      setUri(r.otpauthUri);
    });

  const enable = (e: React.FormEvent) => {
    e.preventDefault();
    return run(async () => {
      const r = await api<{ backupCodes: string[] }>('/api/auth/2fa/enable', { method: 'POST', json: { code } });
      setBackup(r.backupCodes);
      setEnabled(true);
      setSecret('');
      setUri('');
      setCode('');
    });
  };

  const disable = (e: React.FormEvent) => {
    e.preventDefault();
    return run(async () => {
      await api('/api/auth/2fa/disable', { method: 'POST', json: { password, code } });
      setEnabled(false);
      setDisabling(false);
      setPassword('');
      setCode('');
    });
  };

  if (enabled === null) return null;

  return (
    <div className="panel p-5">
      <h3 className="font-bold">التحقق بخطوتين (2FA)</h3>
      <p className="muted mt-1 text-xs">
        {enabled ? 'مفعّل ✅ — كل دخول بيطلب كود من تطبيق المصادقة.' : 'ضيف طبقة أمان: كود من Google Authenticator أو Authy عند الدخول.'}
      </p>

      {backup.length > 0 && (
        <div className="mt-3 rounded-xl border border-gold-300/30 bg-black/40 p-3">
          <p className="text-xs font-semibold text-gold-300">أكواد احتياطية — احفظها دلوقتي، مش هتظهر تاني:</p>
          <pre dir="ltr" className="mt-2 text-sm">{backup.join('\n')}</pre>
        </div>
      )}

      {!enabled && !secret && (
        <button onClick={start} disabled={busy} className="btn-gold mt-3">تفعيل</button>
      )}

      {!enabled && secret && (
        <form onSubmit={enable} className="mt-3 space-y-3">
          <p className="text-xs">امسح الـ QR بتطبيق المصادقة (Google Authenticator / Authy)، أو أدخل المفتاح يدويًا، ثم اكتب الكود:</p>
          {qr && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={qr} alt="2FA QR code" width={200} height={200} className="mx-auto rounded-lg bg-white p-2" />
          )}
          <code dir="ltr" className="block break-all rounded-lg bg-black/50 p-2 text-sm">{secret}</code>
          <a href={uri} className="text-xs text-gold-300 underline">فتح في تطبيق المصادقة</a>
          <input
            inputMode="numeric"
            autoComplete="one-time-code"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            className="input"
            placeholder="123456"
            required
          />
          <button disabled={busy} className="btn-gold w-full">تأكيد وتفعيل</button>
        </form>
      )}

      {enabled && !disabling && (
        <button onClick={() => setDisabling(true)} className="btn-ghost mt-3">إيقاف</button>
      )}
      {enabled && disabling && (
        <form onSubmit={disable} className="mt-3 space-y-3">
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} className="input" placeholder="كلمة المرور" required />
          <input value={code} onChange={(e) => setCode(e.target.value)} className="input" placeholder="كود التحقق أو كود احتياطي" required />
          <button disabled={busy} className="btn-gold w-full">تأكيد الإيقاف</button>
        </form>
      )}

      {err && <p className="mt-3 text-xs text-red-300">{err}</p>}
    </div>
  );
}
