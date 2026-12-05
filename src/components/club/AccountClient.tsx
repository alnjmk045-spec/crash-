'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { api, money } from '@/lib/client';
import type { Lang } from '@/lib/i18n';

export function AccountClient({
  lang,
  currency,
  documents,
  initial
}: {
  lang: Lang;
  currency: string;
  initial: {
    kycStatus: string;
    ageVerified: boolean;
    selfExcludedUntil: string | null;
    dailyDepositLimit: number | null;
    dailyLossLimit: number | null;
    sessionLimitMin: number | null;
  };
  documents: { id: string; kind: string; fileName: string; sizeBytes: number; status: string; createdAt: string }[];
}) {
  const ar = lang === 'ar';
  const router = useRouter();
  const locale = ar ? 'ar-EG' : 'en-US';

  const [depositLimit, setDepositLimit] = useState<number | ''>(initial.dailyDepositLimit ?? '');
  const [lossLimit, setLossLimit] = useState<number | ''>(initial.dailyLossLimit ?? '');
  const [sessionLimit, setSessionLimit] = useState<number | ''>(initial.sessionLimitMin ?? '');
  const [excludeDays, setExcludeDays] = useState<number | ''>('');
  const [msg, setMsg] = useState<{ tone: 'good' | 'bad' | 'warn'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function saveLimits(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      await api('/api/club/account', {
        method: 'PATCH',
        json: {
          dailyDepositLimit: depositLimit === '' ? null : Math.floor(Number(depositLimit)),
          dailyLossLimit: lossLimit === '' ? null : Math.floor(Number(lossLimit)),
          sessionLimitMin: sessionLimit === '' ? null : Math.floor(Number(sessionLimit))
        }
      });
      setMsg({ tone: 'good', text: ar ? 'تم حفظ الحدود. تُطبَّق على الطلبات الجديدة فورًا.' : 'Limits saved. They apply to new requests immediately.' });
      router.refresh();
    } catch (err) {
      setMsg({ tone: 'bad', text: err instanceof Error ? err.message : ar ? 'فشل الحفظ' : 'Save failed' });
    } finally {
      setBusy(false);
    }
  }

  async function selfExclude() {
    if (!excludeDays || Number(excludeDays) < 1) {
      setMsg({ tone: 'warn', text: ar ? 'اختر عدد الأيام أولًا.' : 'Choose a number of days first.' });
      return;
    }
    const days = Math.floor(Number(excludeDays));
    if (!window.confirm(ar ? `سيتم إيقاف حسابك عن اللعب لمدة ${days} يومًا. لا يمكن التراجع.` : `Your account will be blocked from play for ${days} days. This cannot be undone.`)) return;
    setBusy(true);
    setMsg(null);
    try {
      await api('/api/club/account', { method: 'PATCH', json: { selfExcludeDays: days } });
      setMsg({ tone: 'good', text: ar ? 'تم تفعيل الاستبعاد الذاتي. لن يمكنك اللعب حتى انتهاء المدة.' : 'Self-exclusion is active. You cannot play until it expires.' });
      setExcludeDays('');
      router.refresh();
    } catch (err) {
      setMsg({ tone: 'bad', text: err instanceof Error ? err.message : ar ? 'فشل التنفيذ' : 'Failed' });
    } finally {
      setBusy(false);
    }
  }

  async function submitKyc() {
    setBusy(true);
    setMsg(null);
    try {
      await api('/api/club/account', { method: 'PATCH', json: { submitKyc: true } });
      setMsg({
        tone: 'good',
        text: ar
          ? 'تم إرسال طلب التوثيق. سيراجعه فريق الامتثال، ولن يُفعَّل السحب قبل الموافقة.'
          : 'Verification requested. The compliance team will review it; withdrawals stay disabled until it is approved.'
      });
      router.refresh();
    } catch (err) {
      setMsg({ tone: 'bad', text: err instanceof Error ? err.message : ar ? 'فشل الإرسال' : 'Failed' });
    } finally {
      setBusy(false);
    }
  }

  const excluded = initial.selfExcludedUntil ? new Date(initial.selfExcludedUntil) > new Date() : false;

  return (
    <>
      {msg && (
        <div className="club-alert" data-tone={msg.tone} style={{ marginBottom: 16 }}>
          {msg.text}
        </div>
      )}

      {excluded && (
        <div className="club-alert" data-tone="bad" style={{ marginBottom: 16 }}>
          {ar
            ? `الحساب مستبعد ذاتيًا حتى ${new Date(initial.selfExcludedUntil!).toLocaleString(locale)}.`
            : `Account self-excluded until ${new Date(initial.selfExcludedUntil!).toLocaleString(locale)}.`}
        </div>
      )}

      <div className="club-stage">
        <form className="club-panel" onSubmit={saveLimits}>
          <h2>{ar ? 'حدود اللعب المسؤول' : 'Responsible play limits'}</h2>
          <p className="club-hint">
            {ar
              ? 'كل الحدود اختيارية. اتركها فارغة لاستخدام الحد العام للمنصة. القيم بالوحدات الصغرى (سنت).'
              : 'Every limit is optional. Leave a field empty to use the platform default. Values are in minor units (cents).'}
          </p>

          <div className="club-field">
            <label htmlFor="a-dep">{ar ? 'حد الإيداع اليومي' : 'Daily deposit limit'}</label>
            <input
              id="a-dep"
              className="club-input"
              type="number"
              min={0}
              step={100}
              value={depositLimit}
              onChange={(e) => setDepositLimit(e.target.value === '' ? '' : Number(e.target.value))}
              placeholder={ar ? 'بدون حد شخصي' : 'No personal cap'}
            />
            {depositLimit !== '' && <div className="club-hint">{money(Number(depositLimit), currency, locale)}</div>}
          </div>

          <div className="club-field">
            <label htmlFor="a-loss">{ar ? 'حد الخسارة اليومي' : 'Daily loss limit'}</label>
            <input
              id="a-loss"
              className="club-input"
              type="number"
              min={0}
              step={100}
              value={lossLimit}
              onChange={(e) => setLossLimit(e.target.value === '' ? '' : Number(e.target.value))}
              placeholder={ar ? 'بدون حد شخصي' : 'No personal cap'}
            />
            {lossLimit !== '' && <div className="club-hint">{money(Number(lossLimit), currency, locale)}</div>}
          </div>

          <div className="club-field">
            <label htmlFor="a-session">{ar ? 'حد الجلسة (دقائق)' : 'Session limit (minutes)'}</label>
            <input
              id="a-session"
              className="club-input"
              type="number"
              min={0}
              max={1440}
              step={5}
              value={sessionLimit}
              onChange={(e) => setSessionLimit(e.target.value === '' ? '' : Number(e.target.value))}
              placeholder={ar ? 'بدون حد' : 'No limit'}
            />
          </div>

          <button type="submit" className="club-btn club-btn-gold" style={{ width: '100%' }} disabled={busy}>
            {ar ? 'حفظ الحدود' : 'Save limits'}
          </button>
        </form>

        <div style={{ display: 'grid', gap: 14 }}>
          <div className="club-panel">
            <h3 style={{ marginTop: 0 }}>{ar ? 'توثيق الهوية (KYC)' : 'Identity verification (KYC)'}</h3>
            <div className="club-row">
              <span>{ar ? 'الحالة' : 'Status'}</span>
              <strong>{initial.kycStatus}</strong>
            </div>
            <div className="club-row">
              <span>{ar ? 'العمر موثّق' : 'Age verified'}</span>
              <strong>{initial.ageVerified ? (ar ? 'نعم' : 'Yes') : ar ? 'لا' : 'No'}</strong>
            </div>
            {initial.kycStatus === 'NONE' && (
              <button type="button" className="club-btn club-btn-line" style={{ width: '100%', marginTop: 12 }} onClick={submitKyc} disabled={busy}>
                {ar ? 'إرسال طلب التوثيق' : 'Request verification'}
              </button>
            )}
            <p className="club-hint" style={{ marginTop: 10 }}>
              {ar
                ? 'التوثيق شرط للسحب في الوضع المباشر. لا تُطلب كلمة المرور ولا تُخزَّن صور المستندات داخل هذه الصفحة.'
                : 'Verification is required to withdraw in live mode. Your password is never requested and document images are not stored on this page.'}
            </p>
          </div>

          <div className="club-panel">
            <h3 style={{ marginTop: 0 }}>{ar ? 'رفع مستندات التوثيق' : 'Upload verification documents'}</h3>
            <KycUploader ar={ar} documents={documents} />
          </div>

          <div className="club-panel">
            <h3 style={{ marginTop: 0 }}>{ar ? 'الاستبعاد الذاتي' : 'Self-exclusion'}</h3>
            <p className="club-hint">
              {ar
                ? 'إيقاف كامل للعب والإيداع لمدة تختارها. لا يمكن إلغاؤه قبل انتهاء المدة.'
                : 'A full block on play and deposits for a period you choose. It cannot be cancelled before it expires.'}
            </p>
            <div className="club-field">
              <label htmlFor="a-excl">{ar ? 'عدد الأيام' : 'Number of days'}</label>
              <input
                id="a-excl"
                className="club-input"
                type="number"
                min={1}
                max={365}
                value={excludeDays}
                onChange={(e) => setExcludeDays(e.target.value === '' ? '' : Number(e.target.value))}
                placeholder={ar ? 'مثال: 30' : 'e.g. 30'}
              />
            </div>
            <button type="button" className="club-btn club-btn-ghost" style={{ width: '100%', borderColor: 'var(--c-loss)', color: 'var(--c-loss)' }} onClick={selfExclude} disabled={busy || excluded}>
              {ar ? 'تفعيل الاستبعاد الذاتي' : 'Activate self-exclusion'}
            </button>
          </div>
        </div>
      </div>
    </>
  );
}


function KycUploader({
  ar,
  documents
}: {
  ar: boolean;
  documents: { id: string; kind: string; fileName: string; sizeBytes: number; status: string; createdAt: string }[];
}) {
  const router = useRouter();
  const [kind, setKind] = useState('ID');
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: 'good' | 'bad'; text: string } | null>(null);

  const MAX = 1_500_000;

  async function upload() {
    if (!file) return;
    if (file.size > MAX) {
      setMsg({ tone: 'bad', text: ar ? 'الحد الأقصى 1.5 ميجابايت.' : 'Maximum size is 1.5 MB.' });
      return;
    }
    setBusy(true);
    setMsg(null);
    try {
      const data = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('read failed'));
        reader.readAsDataURL(file);
      });
      await api('/api/club/kyc', {
        method: 'POST',
        json: { kind, fileName: file.name, mimeType: file.type, data }
      });
      setMsg({ tone: 'good', text: ar ? 'تم رفع المستند وسيراجعه فريق الامتثال.' : 'Document uploaded and queued for review.' });
      setFile(null);
      router.refresh();
    } catch (err) {
      setMsg({ tone: 'bad', text: err instanceof Error ? err.message : ar ? 'فشل الرفع' : 'Upload failed' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <p className="club-hint" style={{ marginTop: 0 }}>
        {ar
          ? 'ارفع صورة واضحة للهوية أو جواز السفر أو إثبات العنوان. الحد الأقصى 1.5 ميجابايت، والصيغ المقبولة JPG وPNG وWEBP وPDF. المستندات تُخزَّن مشفّرة على الخادم ولا تُعرض في هذه الصفحة بعد الرفع.'
          : 'Upload a clear photo of your ID, passport or proof of address. Maximum 1.5 MB; JPG, PNG, WEBP and PDF are accepted. Documents are stored server-side and are not re-displayed here after upload.'}
      </p>

      <div className="club-field">
        <label>{ar ? 'نوع المستند' : 'Document type'}</label>
        <select className="club-input" value={kind} onChange={(e) => setKind(e.target.value)}>
          <option value="ID">{ar ? 'بطاقة هوية' : 'National ID'}</option>
          <option value="PASSPORT">{ar ? 'جواز سفر' : 'Passport'}</option>
          <option value="PROOF_OF_ADDRESS">{ar ? 'إثبات عنوان' : 'Proof of address'}</option>
          <option value="SELFIE">{ar ? 'صورة شخصية' : 'Selfie'}</option>
        </select>
      </div>

      <div className="club-field">
        <label>{ar ? 'الملف' : 'File'}</label>
        <input
          className="club-input"
          type="file"
          accept="image/jpeg,image/png,image/webp,application/pdf"
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
        />
      </div>

      <button type="button" className="club-btn club-btn-gold" onClick={upload} disabled={busy || !file}>
        {busy ? (ar ? 'جارٍ الرفع…' : 'Uploading…') : ar ? 'رفع المستند' : 'Upload document'}
      </button>

      {msg && (
        <div className="club-alert" data-tone={msg.tone} style={{ marginTop: 12 }}>
          {msg.text}
        </div>
      )}

      {documents.length > 0 && (
        <table className="club-table" style={{ marginTop: 16 }}>
          <thead>
            <tr>
              <th>{ar ? 'النوع' : 'Type'}</th>
              <th>{ar ? 'الملف' : 'File'}</th>
              <th>{ar ? 'الحجم' : 'Size'}</th>
              <th>{ar ? 'الحالة' : 'Status'}</th>
            </tr>
          </thead>
          <tbody>
            {documents.map((d) => (
              <tr key={d.id}>
                <td>{d.kind}</td>
                <td style={{ maxWidth: 220, overflow: 'hidden', textOverflow: 'ellipsis' }}>{d.fileName}</td>
                <td>{(d.sizeBytes / 1024).toFixed(0)} KB</td>
                <td>{d.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
